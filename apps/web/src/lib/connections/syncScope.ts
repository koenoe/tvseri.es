import type { AppSinceBack } from '@tvseri.es/schemas';
import { formatGrouped } from '@tvseri.es/utils';
import { startOfDay, startOfYear, subDays, subMonths } from 'date-fns';
import {
  DAY_MONTH_PATTERN,
  DAY_MONTH_YEAR_PATTERN,
  LONG_DAY_MONTH_YEAR_PATTERN,
} from '@/lib/format/date';
import { formatLocalDate } from '@/lib/format/datePattern';

/**
 * A first sync's "How far back": from a day's start (local time), or the
 * whole history. Only the first sync on a connection asks.
 */
export type SyncScopeChoice =
  | Readonly<{ kind: 'since'; since: number }>
  | Readonly<{ kind: 'everything' }>;

export type SinceChoice = Readonly<{ day: number; key: string; label: string }>;

const dayOf = (at: number) => startOfDay(at).getTime();

/** How a quick day is found: back from today, the year's first, or where the last sync reached */
export type SinceBack = AppSinceBack;

const THREE_MONTHS: SinceBack = { count: 3, kind: 'months' };

/** A week, a month and three months back, and the year's start */
const QUICK_DAYS: ReadonlyArray<
  Readonly<{ back: SinceBack; key: string; label: string }>
> = [
  { back: { count: 7, kind: 'days' }, key: '1w', label: '1 week ago' },
  { back: { count: 1, kind: 'months' }, key: '1m', label: '1 month ago' },
  { back: THREE_MONTHS, key: '3m', label: '3 months ago' },
  { back: { kind: 'start-of-year' }, key: 'year', label: 'Start of the year' },
];

const LAST_SYNC: SinceBack = { kind: 'last-sync' };

/** The How far back row's title: the first sync's choice, and a live pass's line */
export const HOW_FAR_BACK = 'How far back';

/** The How far back row's lines: `{day}` the day written out, `{count}` the episodes */
export const SINCE_LINES = {
  everything: 'Your whole history, in one go.',
  everythingCounted: 'All {count} episodes in its history, in one go.',
  lastSync:
    'Carries on from your last sync. Pick an earlier day to read further back.',
  since: 'From {day} to today.',
} as const;

/**
 * The quick days and the day first shown, as definitions: the page finds
 * each on the browser's clock, the app on the phone's, from this one table.
 * After linking again (`resumeFrom`) the last sync's day leads instead of
 * the week, and is the day first shown instead of three months back.
 */
export const sinceDefinitions = (resumeFrom: number | null) => ({
  choices:
    resumeFrom === null
      ? QUICK_DAYS
      : [
          { back: LAST_SYNC, key: 'last', label: 'Last sync' },
          ...QUICK_DAYS.slice(1),
        ],
  first: resumeFrom === null ? THREE_MONTHS : LAST_SYNC,
});

/** `back`'s day from `now`, at the day's start (local time) */
const sinceDay = (back: SinceBack, now: number, resumeFrom: number | null) => {
  switch (back.kind) {
    case 'days':
      return dayOf(subDays(now, back.count).getTime());
    case 'months':
      return dayOf(subMonths(now, back.count).getTime());
    case 'start-of-year':
      return startOfYear(now).getTime();
    case 'last-sync':
      return resumeFrom === null
        ? dayOf(subMonths(now, 3).getTime())
        : dayOf(resumeFrom);
  }
};

/** Where the last connection's sync reached; else three months back */
export const defaultSince = (now: number, resumeFrom: number | null) =>
  sinceDay(sinceDefinitions(resumeFrom).first, now, resumeFrom);

/**
 * The picker's quick days: a week, a month and three months back, and the
 * year's start; after linking again, the last sync's day leads instead of
 * the week
 */
export const sinceChoices = (
  now: number,
  resumeFrom: number | null,
): ReadonlyArray<SinceChoice> =>
  sinceDefinitions(resumeFrom).choices.map(({ back, key, label }) => ({
    day: sinceDay(back, now, resumeFrom),
    key,
    label,
  }));

/** "August 19, 2026" */
export const formatSinceDay = (day: number) =>
  formatLocalDate(day, LONG_DAY_MONTH_YEAR_PATTERN);

/** The day button's words: "Aug 19", with the year only when it isn't this one */
export const formatSinceButton = (day: number, now: number) =>
  formatLocalDate(
    day,
    new Date(day).getFullYear() === new Date(now).getFullYear()
      ? DAY_MONTH_PATTERN
      : DAY_MONTH_YEAR_PATTERN,
  );

/**
 * The How far back row's line: what the choice reads. `everything`: the
 * service's own words for Everything, when its history isn't one list
 */
export const sinceLine = (
  scope: SyncScopeChoice,
  resumeFrom: number | null,
  total: number | null,
  everything?: string,
) => {
  if (scope.kind === 'everything') {
    if (everything) {
      return everything;
    }
    return total === null
      ? SINCE_LINES.everything
      : SINCE_LINES.everythingCounted.replace('{count}', formatGrouped(total));
  }
  return resumeFrom !== null && scope.since === dayOf(resumeFrom)
    ? SINCE_LINES.lastSync
    : SINCE_LINES.since.replace('{day}', formatSinceDay(scope.since));
};
