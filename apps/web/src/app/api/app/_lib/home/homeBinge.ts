import type { AppHomeFeature, Feature, TvSeries } from '@tvseri.es/schemas';
import {
  type BingeChoice,
  bingeChoices,
  bingeFacts,
} from '@/lib/home/bingeChoices';
import {
  ANOTHER_LABEL,
  bingeLine,
  DEFAULT_MODE,
  DEFAULT_PER_NIGHT,
  DONE_LABEL,
  EACH_NIGHT_LABEL,
  EACH_NIGHT_NOTE,
  ladderNote,
  ladderTitle,
  NIGHTS_LABEL,
  TONIGHT_LABEL,
} from '@/lib/home/bingeCopy';
import {
  landingLabel,
  NIGHTS_OPTIONS,
  PER_NIGHT_OPTIONS,
  perNightLabel,
  planBinge,
} from '@/lib/home/bingePlan';
import { openLabel } from '@/lib/home/homeCopy';

import { showTile } from './homeTile';

type Binge = NonNullable<AppHomeFeature['binge']>;
type Plan = Binge['choices'][number]['plans'][number];

/**
 * Every pace's plan for one show (`planBinge`, the web card's own),
 * from the answer's day: each Each night option × each Nights option
 */
function plansOf(choice: BingeChoice, today: string): ReadonlyArray<Plan> {
  const title = ladderTitle(choice.seasons);
  return NIGHTS_OPTIONS.flatMap(({ mode }) =>
    PER_NIGHT_OPTIONS.map((perNight) => {
      const input = { mode, perNight, seasons: choice.seasons, today };
      const plan = planBinge(input);
      return {
        finish: plan.finish,
        fromTonight: plan.fromTonight,
        ladder: {
          halfway: plan.halfway && { ...plan.halfway },
          note: ladderNote(plan.grouped),
          rows: plan.rows.map((row) => ({ ...row })),
          ticks: plan.ticks.map((tick) => ({ ...tick })),
          title,
        },
        landing: landingLabel(input),
        line: [...bingeLine({ mode, perNight, plan, runtime: choice.runtime })],
        nights: mode,
        perNight,
      };
    }),
  );
}

const WORDS: Binge['words'] = {
  another: ANOTHER_LABEL,
  defaults: { nights: DEFAULT_MODE, perNight: DEFAULT_PER_NIGHT },
  done: DONE_LABEL,
  eachNight: EACH_NIGHT_LABEL,
  eachNightNote: EACH_NIGHT_NOTE,
  nights: NIGHTS_LABEL,
  nightsOptions: NIGHTS_OPTIONS.map(({ label, mode }) => ({
    label,
    nights: mode,
  })),
  perNightOptions: PER_NIGHT_OPTIONS.map((perNight) => ({
    label: perNightLabel(perNight),
    perNight,
  })),
  tonight: TONIGHT_LABEL,
};

/**
 * The Binge calculator (`bingeChoices`): each show with its tile and its
 * plans from `today`, the answer's day; null without a show to plan
 */
export function appBinge(
  feature: Extract<Feature, Readonly<{ kind: 'binge' }>>,
  today: string,
): Binge | null {
  const series = new Map<number, TvSeries>([
    [feature.series.id, feature.series],
    ...(feature.shows ?? []).map(
      (show) => [show.series.id, show.series] as const,
    ),
  ]);
  const choices = bingeChoices(feature).flatMap((choice) => {
    const show = series.get(choice.id);
    return show
      ? [
          {
            facts: bingeFacts(choice),
            open: openLabel(choice.title),
            plans: [...plansOf(choice, today)],
            runtime: choice.runtime,
            seasons: [...choice.seasons],
            show: showTile(show),
          },
        ]
      : [];
  });
  return choices.length > 0 ? { choices, words: WORDS } : null;
}
