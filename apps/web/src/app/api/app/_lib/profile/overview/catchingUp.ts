import 'server-only';

import type { Overview } from '@tvseri.es/schemas';
import { formatRuntime } from '@tvseri.es/utils';
import { runChips, runPlan, runwayView } from '@/lib/profile/runway';
import type { OwnerLane } from './lane';

/** The series behind, each with its run and its runway */
export const catchingUpLane = (
  overview: Overview,
): OwnerLane<'catchingUp'> => ({
  items: overview.catchingUp.map((item) => {
    const plan = runPlan(item);
    const rv = runwayView(item);
    const firstChip = runChips(item)[0];
    return {
      backdropColor: '',
      chips: plan.chips.map((chip, idx) => ({
        code: chip.code,
        episode: chip.episode,
        label: chip.label,
        runtime: item.episodeRuntimes[idx] ?? null,
      })),
      nextCode: item.nextUp,
      nextSeasonChip: plan.next?.chip ?? null,
      nextTitle: '',
      overflowCount: plan.more.wide,
      poster: item.posterImage,
      runtimeText: formatRuntime(item.runtimeMinutes),
      runway: rv
        ? rv.kind === 'out'
          ? {
              date: rv.date,
              daysToGo: null,
              kind: 'out-now' as const,
              label: `${rv.chip} out now`,
            }
          : {
              date: rv.date,
              daysToGo:
                item.runway?.state === 'upcoming' ? item.runway.daysToGo : null,
              kind: 'upcoming' as const,
              label: rv.countdown,
            }
        : null,
      season: firstChip?.season ?? 1,
      seriesId: item.seriesId,
      slug: item.slug,
      title: item.title,
      waitingCount: item.waiting,
    };
  }),
});
