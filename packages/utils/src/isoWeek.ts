import { DAY_MS } from './time/utc';

/** The Monday of ISO week 1 of `year` (on or before 4 January), UTC ms */
export const firstMondayOf = (year: number): number => {
  const january4 = Date.UTC(year, 0, 4);
  const weekday = (new Date(january4).getUTCDay() + 6) % 7; // Monday 0
  return january4 - weekday * DAY_MS;
};

/** The last week index of a year: ISO week 53 */
const LAST_WEEK_INDEX = 52;

/**
 * The week (0 to 52) a moment falls in for `year`, as the stats API counts
 * them: the ISO week minus one, with the days before ISO week 1 in week 0
 * and the days after the year's last ISO week in week 52.
 */
export const yearWeekIndex = (ms: number, year: number): number => {
  const index = Math.floor((ms - firstMondayOf(year)) / (7 * DAY_MS));
  return Math.min(LAST_WEEK_INDEX, Math.max(0, index));
};
