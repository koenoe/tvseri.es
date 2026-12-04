import { DAY_MS } from '@tvseri.es/utils';

import {
  type DayParts,
  dayMonth,
  dayMonthYear,
  utcParts,
  zonedDayParts,
} from './date';
import { SHORT_WEEKDAYS } from './months';

/** `'utc'` or an IANA zone name (`viewerTimeZone()` for the viewer's own) */
type Zone = string;

type WhenOptions = Readonly<{
  /** "Today" / "Yesterday" (default) or "today" / "yesterday" for "Watched today" */
  capital?: boolean;
  /**
   * Whose day it is: `'utc'` (default) is the API's day, the same on the
   * server, in every browser and on every page; an IANA zone is the
   * viewer's own day, only for a line that also shows a clock time.
   */
  zone?: Zone;
}>;

const partsIn = (date: Date, zone: Zone): DayParts =>
  zone === 'utc' ? utcParts(date) : zonedDayParts(date.getTime(), zone);

const dayNumber = ({ day, month, year }: DayParts) =>
  Date.UTC(year, month, day) / DAY_MS;

/**
 * The one "when" ladder for a day in the past: "Today", "Yesterday", the
 * weekday within the last week ("Wed"), "Jan 8" this year (no weekday),
 * "Jan 8, 2025" before. Pure: `now` is an argument.
 */
export function formatWhen(
  at: string | number | Date,
  now: number,
  { capital = true, zone = 'utc' }: WhenOptions = {},
): string {
  const date = new Date(at);
  const day = partsIn(date, zone);
  const today = partsIn(new Date(now), zone);
  const diff = dayNumber(today) - dayNumber(day);
  if (diff === 0) {
    return capital ? 'Today' : 'today';
  }
  if (diff === 1) {
    return capital ? 'Yesterday' : 'yesterday';
  }
  if (diff > 1 && diff < 7) {
    const weekday = new Date(
      Date.UTC(day.year, day.month, day.day),
    ).getUTCDay();
    return SHORT_WEEKDAYS[weekday] ?? '';
  }
  return day.year === today.year ? dayMonth(day) : dayMonthYear(day);
}
