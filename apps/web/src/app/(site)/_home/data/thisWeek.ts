import type { ComingUpItem } from '@tvseri.es/schemas';

/** Today and the six days after it */
const WEEK_DAYS = 7;
/** The tickets the row draws at most */
const THIS_WEEK_LIMIT = 8;

/**
 * "This week for you": the viewer's own airings (the overview's Coming up,
 * the same read and window rules as the profile) in the next seven days,
 * today first, then by date; eight at most. A show airing on two days is
 * two tickets, as on the calendar.
 */
export function thisWeekOf(
  comingUp: ReadonlyArray<ComingUpItem>,
): ReadonlyArray<ComingUpItem> {
  // filter makes a copy: sorting it leaves the read as it was
  return comingUp
    .filter((item) => item.daysToGo >= 0 && item.daysToGo < WEEK_DAYS)
    .sort((a, b) => a.daysToGo - b.daysToGo)
    .slice(0, THIS_WEEK_LIMIT);
}
