import 'server-only';

import type { Overview } from '@tvseri.es/schemas';
import { formatRuntime } from '@tvseri.es/utils';
import {
  nextUpTitle,
  runChips,
  runPlan,
  runwayView,
} from '@/lib/profile/runway';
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
      chips: plan.chips.map((chip) => ({
        code: chip.code,
        episode: chip.episode,
        label: chip.label,
      })),
      nextCode: item.nextUp,
      nextSeasonChip: plan.next?.chip ?? null,
      nextTitle: nextUpTitle(item, overview.upNext),
      overflowCount: plan.more.wide,
      poster: item.posterImage,
      runtimeText: formatRuntime(item.runtimeMinutes),
      runway:
        item.runway && rv
          ? {
              airDate: item.runway.date,
              date: rv.date,
              kind: rv.kind === 'out' ? 'out-now' : 'upcoming',
              label: rv.kind === 'out' ? `${rv.chip} out now` : null,
            }
          : null,
      season: firstChip?.season ?? 1,
      seriesId: item.seriesId,
      title: item.title,
      waitingCount: item.waiting,
    };
  }),
});
