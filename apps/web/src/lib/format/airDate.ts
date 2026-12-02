import {
  type DayParts,
  dayMonth,
  dayMonthYear,
  longWeekdayMonthDay,
  weekdayDayMonth,
  yearSuffix,
} from './date';

/** `YYYY-MM-DD` (or an ISO string) → its calendar day, or null (also for a day that doesn't exist, like 2024-02-30) */
export function airDay(airDate: string): DayParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(airDate);
  if (!match) {
    return null;
  }
  const parts = {
    day: Number(match[3]),
    month: Number(match[2]) - 1,
    year: Number(match[1]),
  };
  const date = new Date(Date.UTC(parts.year, parts.month, parts.day));
  return date.getUTCMonth() === parts.month && date.getUTCDate() === parts.day
    ? parts
    : null;
}

/** A calendar day's weekday, 0 = Sunday */
const weekdayOf = (parts: DayParts) =>
  new Date(Date.UTC(parts.year, parts.month, parts.day)).getUTCDay();

/**
 * "Fri Nov 13": an air date's weekday and day, or, when `now` is given and
 * the year is not the current one, the date with its year instead of the
 * weekday ("Jan 8, 2027"); '' for no date. The one air-date wording: "next
 * Fri Nov 13" in a sentence, "Airs Fri Nov 13" in a chip. Without a `now` (a
 * prerendered shell has none) the year is left out.
 */
export function formatAirWeekdayDate(airDate: string, now?: number): string {
  const parts = airDay(airDate);
  if (!parts) {
    return '';
  }
  const weekday = weekdayOf(parts);
  return now === undefined || parts.year === new Date(now).getUTCFullYear()
    ? weekdayDayMonth(parts, weekday)
    : dayMonthYear(parts);
}

/**
 * "Thu Jan 28, 2027": an air date with its weekday and year, for a date
 * that may be a year or more away and is read where no `now` is (a cached
 * page); '' for no date
 */
export function formatAirWeekdayDayYear(airDate: string): string {
  const parts = airDay(airDate);
  return parts
    ? `${weekdayDayMonth(parts, weekdayOf(parts))}${yearSuffix(parts.year)}`
    : '';
}

/** "Friday November 20": an air date spelled out for a label; '' for no date */
export function spokenAirDate(airDate: string): string {
  const parts = airDay(airDate);
  return parts ? longWeekdayMonthDay(parts, weekdayOf(parts)) : '';
}

/** "Nov 13": an air date's day without its weekday (a phone's short line); '' for no date */
export function formatAirDayMonth(airDate: string): string {
  const parts = airDay(airDate);
  return parts ? dayMonth(parts) : '';
}
