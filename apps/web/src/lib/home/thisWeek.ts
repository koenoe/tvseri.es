import { MIN_POSTERS } from '@tvseri.es/constants';
import type { ComingUpItem } from '@tvseri.es/schemas';

/** Today and the six days after it */
const WEEK_DAYS = 7;
const THIS_WEEK_LIMIT = 8;

/**
 * "This week for you": the viewer's own airings (the overview's Coming up,
 * the same read and window rules as the profile) in the next seven days,
 * today first, then by date; eight at most. A series airing on two days is
 * two tickets, as on the calendar. A week of fewer than three series is no row
 * (three tickets fill its column): the profile and the calendar have them.
 */
export function thisWeekOf(
  comingUp: ReadonlyArray<ComingUpItem>,
): ReadonlyArray<ComingUpItem> {
  const week = comingUp.filter(
    (item) => item.daysToGo >= 0 && item.daysToGo < WEEK_DAYS,
  );
  if (new Set(week.map((item) => item.seriesId)).size < MIN_POSTERS) {
    return [];
  }
  return week
    .sort((a, b) => a.daysToGo - b.daysToGo)
    .slice(0, THIS_WEEK_LIMIT);
}
