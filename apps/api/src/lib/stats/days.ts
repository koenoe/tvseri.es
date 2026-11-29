/**
 * What a day and a year are in Stats: the user's local day (`dayKeyIn` in
 * the zone of their country, `timeZoneForCountry`) and the local year those
 * days make. Every count of days, weeks and episodes in a year goes through
 * here, so the tiles, the heatmap, the week chart and the years list agree
 * on where a watch at 00:30 or on New Year's Eve belongs.
 */

import {
  DAY_MS,
  dayKeyIn,
  startOfDayIn,
  yearWeekIndex,
} from '@tvseri.es/utils';

/** A local day (`YYYY-MM-DD`) as the UTC midnight that names it, for day arithmetic */
export const dayMs = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** A year in the zone, as the instants a read by date takes */
export const localYear = (year: number, timeZone: string) =>
  ({
    endDate: new Date(startOfDayIn(`${year + 1}-01-01`, timeZone) - 1),
    startDate: new Date(startOfDayIn(`${year}-01-01`, timeZone)),
  }) as const;

/** The week (0 to 52, `yearWeekIndex`) of the local day a watch falls on */
export const localWeekIndex = (ms: number, timeZone: string, year: number) =>
  yearWeekIndex(dayMs(dayKeyIn(ms, timeZone)), year);

export type DayRun = Readonly<{ days: number; from: string; to: string }>;

/** The longest run of consecutive days (the first one on a tie); null without days */
export const longestRun = (days: Iterable<string>): DayRun | null => {
  const sorted = [...new Set(days)].sort();
  let longest: DayRun | null = null;
  let run: DayRun = { days: 0, from: '', to: '' };
  for (const date of sorted) {
    run =
      run.days > 0 && dayMs(date) - dayMs(run.to) === DAY_MS
        ? { ...run, days: run.days + 1, to: date }
        : { days: 1, from: date, to: date };
    if (!longest || run.days > longest.days) {
      longest = run;
    }
  }
  return longest;
};

/** The year's days so far in the zone: all of a past year, up to today in the current one */
export const daysInYearSoFar = (
  year: number,
  timeZone: string,
  now: number,
) => {
  const today = dayKeyIn(now, timeZone);
  const last = today.startsWith(`${year}-`) ? today : `${year}-12-31`;
  return Math.max(1, (dayMs(last) - dayMs(`${year}-01-01`)) / DAY_MS + 1);
};
