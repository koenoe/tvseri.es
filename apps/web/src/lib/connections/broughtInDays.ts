import { DAY_MS } from '@tvseri.es/utils';

import { formatClock } from '@/lib/format/clock';
import {
  type DayParts,
  weekdayDayMonth,
  yearSuffix,
  zonedDayKey,
  zonedDayParts,
} from '@/lib/format/date';

import type { BroughtInFeed } from './broughtInFeed';

type Item = BroughtInFeed['items'][number];

/** A row with its time on the viewer's clock ("21:15") */
export type BroughtInRow = Item & Readonly<{ time: string }>;

/** A day of a timeline, its rows each with its time on the viewer's clock */
export type TimelineDay<T> = Readonly<{
  /** `YYYY-MM-DD`, the viewer's day */
  key: string;
  /** "Today", "Yesterday", "Fri Nov 13", "Wed Dec 31, 2025" */
  label: string;
  rows: ReadonlyArray<T & Readonly<{ time: string }>>;
}>;

export type BroughtInDay = TimelineDay<Item>;

const dayNumber = ({ day, month, year }: DayParts) =>
  Date.UTC(year, month, day) / DAY_MS;

/**
 * The day's heading: Today and Yesterday, then the weekday with the date
 * (the year only off this year). Not `formatWhen`'s ladder: a timeline's
 * heads name the date from the third day on, as History's days do.
 */
function dayLabel(day: DayParts, today: DayParts): string {
  const diff = dayNumber(today) - dayNumber(day);
  if (diff === 0) {
    return 'Today';
  }
  if (diff === 1) {
    return 'Yesterday';
  }
  const weekday = new Date(Date.UTC(day.year, day.month, day.day)).getUTCDay();
  const year = day.year === today.year ? '' : yearSuffix(day.year);
  return `${weekdayDayMonth(day, weekday)}${year}`;
}

/**
 * What was watched by day, in the list's own order (newest first): each day
 * the viewer's own in `timeZone`, each row's time on that clock. Pure: `now`
 * and the zone are arguments.
 */
export function timelineDays<T extends object>(
  items: ReadonlyArray<T>,
  atOf: (item: T) => number,
  now: number,
  timeZone: string,
): ReadonlyArray<TimelineDay<T>> {
  const today = zonedDayParts(now, timeZone);
  const days = new Map<
    string,
    { label: string; rows: (T & { time: string })[] }
  >();
  for (const entry of items) {
    const at = atOf(entry);
    const key = zonedDayKey(at, timeZone);
    let day = days.get(key);
    if (!day) {
      day = { label: dayLabel(zonedDayParts(at, timeZone), today), rows: [] };
      days.set(key, day);
    }
    day.rows.push({ ...entry, time: formatClock(at, timeZone) });
  }
  return [...days].map(([key, { label, rows }]) => ({ key, label, rows }));
}

/** Brought in (`passes-spec` §1.4) by day, in History's zone */
export const broughtInDays = (
  items: ReadonlyArray<Item>,
  now: number,
  timeZone: string,
): ReadonlyArray<BroughtInDay> =>
  timelineDays(items, ({ at }) => at, now, timeZone);
