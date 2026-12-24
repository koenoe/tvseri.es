import type { Premiere } from '@tvseri.es/schemas';
import { daysBetweenUtc } from '@tvseri.es/utils';

/**
 * Premieres as `day`'s row draws them: `daysAway` from that day (the API's
 * count is from the day it built the list, which a cache can serve a day
 * later), none that already aired or has no poster to be drawn as, and the
 * lead first. A lead is drawn on its backdrop; without one it is a small one
 * in its own place.
 */
export function onDay(
  premieres: ReadonlyArray<Premiere>,
  day: string,
): ReadonlyArray<Premiere> {
  const due = premieres
    .map(
      ({ lead, ...premiere }): Premiere => ({
        ...premiere,
        daysAway: daysBetweenUtc(day, premiere.date),
        ...(lead && premiere.series.backdropImage && { lead }),
      }),
    )
    .filter(({ daysAway, series }) => daysAway >= 0 && !!series.posterImage);
  return [
    ...due.filter(({ lead }) => lead),
    ...due.filter(({ lead }) => !lead),
  ];
}
