import type { AppSinceScope, SinceBack } from '@tvseri.es/schemas';
import { instantIn, zonedParts } from '@tvseri.es/utils';
import { startOfYear, subDays, subMonths } from 'date-fns';

import {
  DAY_MONTH_PATTERN,
  DAY_MONTH_YEAR_PATTERN,
  LONG_DAY_MONTH_YEAR_PATTERN,
} from '@/lib/format/date';
import { formatZonedDate } from '@/lib/format/datePattern';
import { viewerTimeZone } from '@/lib/format/viewerZone';

/**
 * A first sync's "How far back": from a day's start (the viewer's own day),
 * or the whole history. Only the first sync on a connection asks. The web's
 * page asks in the browser and the native app on the device, each in its
 * viewer's zone (`contract/rules/connected-apps`), from one table of
 * definitions (`sinceScope`, in the schema's own types): the page's are
 * these, and the app's are handed over with its card
 * (`AppConnectionCardSchema.scope`), so a change here is the app's too.
 */
export type SyncScopeChoice =
  | Readonly<{ kind: 'since'; since: number }>
  | Readonly<{ kind: 'everything' }>;

export type SinceChoice = Readonly<{ day: number; key: string; label: string }>;

/** A week, a month and three months back, and the year's start */
const QUICK_DAYS: ReadonlyArray<
  Readonly<{ back: SinceBack; id: string; label: string }>
> = [
  { back: { count: 7, kind: 'days' }, id: '1w', label: '1 week ago' },
  { back: { count: 1, kind: 'months' }, id: '1m', label: '1 month ago' },
  { back: { count: 3, kind: 'months' }, id: '3m', label: '3 months ago' },
  { back: { kind: 'start-of-year' }, id: 'year', label: 'Start of the year' },
];

const LAST_SYNC: SinceBack = { kind: 'last-sync' };

const LINES: AppSinceScope['lines'] = {
  everything: 'Your whole history, in one go.',
  everythingCounted: 'All {count} episodes in its history, in one go.',
  lastSync:
    'Carries on from your last sync. Pick an earlier day to read further back.',
  since: 'From {day} to today.',
};

/**
 * How far back for a connection: after linking again (`resumeFrom`, where
 * the last sync reached), the last sync's day leads the quick days and is
 * the day first shown, instead of the week and three months back.
 */
export const sinceScope = (resumeFrom: number | null): AppSinceScope => ({
  choices:
    resumeFrom === null
      ? [...QUICK_DAYS]
      : [
          { back: LAST_SYNC, id: 'last', label: 'Last sync' },
          ...QUICK_DAYS.slice(1),
        ],
  first: resumeFrom === null ? { count: 3, kind: 'months' } : LAST_SYNC,
  lines: LINES,
});

/** The day an instant falls on in `zone`, at its start: its midnight */
const dayOf = (at: number, zone: string): number => {
  const { day, month, year } = zonedParts(at, zone);
  return instantIn({ day, month, year }, zone);
};

/**
 * `at`'s calendar day in `zone`, moved by `move` and taken from its start.
 * The move works on the day's fields alone (a calendar day written as a UTC
 * noon), never on the zone's clocks.
 */
const dayMoved = (
  at: number,
  zone: string,
  move: (day: Date) => Date,
): number => {
  const { day, month, year } = zonedParts(at, zone);
  const moved = move(new Date(Date.UTC(year, month - 1, day, 12)));
  return instantIn(
    {
      day: moved.getUTCDate(),
      month: moved.getUTCMonth() + 1,
      year: moved.getUTCFullYear(),
    },
    zone,
  );
};

/** `back`'s day from `now`: "last-sync" is `resumeFrom`'s day (three months back with none) */
export const sinceDay = (
  back: SinceBack,
  now: number,
  resumeFrom: number | null,
  zone = viewerTimeZone(),
): number => {
  switch (back.kind) {
    case 'days':
      return dayMoved(now, zone, (day) => subDays(day, back.count));
    case 'months':
      return dayMoved(now, zone, (day) => subMonths(day, back.count));
    case 'start-of-year':
      return dayMoved(now, zone, startOfYear);
    case 'last-sync':
      return resumeFrom === null
        ? dayMoved(now, zone, (day) => subMonths(day, 3))
        : dayOf(resumeFrom, zone);
  }
};

/** Where a first sync reads from: three months back, or where the last one reached */
export const defaultSince = (
  now: number,
  resumeFrom: number | null,
  zone = viewerTimeZone(),
) => sinceDay(sinceScope(resumeFrom).first, now, resumeFrom, zone);

/** The picker's quick days, as its definitions find them */
export const sinceChoices = (
  now: number,
  resumeFrom: number | null,
  zone = viewerTimeZone(),
): ReadonlyArray<SinceChoice> =>
  sinceScope(resumeFrom).choices.map(({ back, id, label }) => ({
    day: sinceDay(back, now, resumeFrom, zone),
    key: id,
    label,
  }));

/** A quick day under its name in the picker: "Aug 19, 2026" */
export const formatSinceChoice = (day: number, zone = viewerTimeZone()) =>
  formatZonedDate(day, DAY_MONTH_YEAR_PATTERN, zone);

/** "August 19, 2026" */
export const formatSinceDay = (day: number, zone = viewerTimeZone()) =>
  formatZonedDate(day, LONG_DAY_MONTH_YEAR_PATTERN, zone);

/** The day button's words: "Aug 19", with the year only when it isn't this one */
export const formatSinceButton = (
  day: number,
  now: number,
  zone = viewerTimeZone(),
) =>
  formatZonedDate(
    day,
    zonedParts(day, zone).year === zonedParts(now, zone).year
      ? DAY_MONTH_PATTERN
      : DAY_MONTH_YEAR_PATTERN,
    zone,
  );

// Made on first use: building it loads its locale data, which every page
// that imports this module would pay on load
let count: Intl.NumberFormat | undefined;
const formatCount = (value: number) => {
  count ??= new Intl.NumberFormat('en-GB');
  return count.format(value);
};

/**
 * The How far back row's line: what the choice reads. `everything`: the
 * service's own words for Everything, when its history isn't one list
 */
export const sinceLine = (
  scope: SyncScopeChoice,
  resumeFrom: number | null,
  total: number | null,
  everything?: string,
  zone = viewerTimeZone(),
) => {
  const { lines } = sinceScope(resumeFrom);
  if (scope.kind === 'everything') {
    if (everything) {
      return everything;
    }
    return total === null
      ? lines.everything
      : lines.everythingCounted.replace('{count}', formatCount(total));
  }
  return resumeFrom !== null && scope.since === dayOf(resumeFrom, zone)
    ? lines.lastSync
    : lines.since.replace('{day}', formatSinceDay(scope.since, zone));
};
