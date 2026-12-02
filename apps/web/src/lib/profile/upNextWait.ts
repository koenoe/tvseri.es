import type { UpNextItem } from '@tvseri.es/schemas';

import type { SeasonSectionProps } from '@/components/remote/SeasonSection';
import { formatAirDayMonth } from '@/lib/format/airDate';

/**
 * What an Up next item tells its ⋯ Remote about B: the binge day when the
 * overview sent it (no read), else whether the show airs, so B's slot is
 * kept while the Remote reads it
 */
export const upNextWait = (item: UpNextItem): SeasonSectionProps =>
  item.binge
    ? { binge: { ...item.binge, season: item.season } }
    : { mayWait: item.nextToAir !== null };

/**
 * "7 of 10 out · all out Dec 18": an airing weekly season's drip on an In
 * progress row (aired: watched or skipped, plus what is left to watch);
 * null for a season that doesn't air weekly
 */
export function bingeRowFact(item: UpNextItem): string | null {
  if (!item.binge) {
    return null;
  }
  const aired = (item.seasonDone ?? item.seasonWatched) + item.toWatch;
  const out = `${aired} of ${item.binge.count} out`;
  return item.binge.date
    ? `${out} · all out ${formatAirDayMonth(item.binge.date)}`
    : out;
}
