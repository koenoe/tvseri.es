import { instantIn, zonedParts } from '@tvseri.es/utils';
import { startOfYear, subMonths, subWeeks } from 'date-fns';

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
 * viewer's zone (`contract/rules/connected-apps`).
 */
export type SyncScopeChoice =
  | Readonly<{ kind: 'since'; since: number }>
  | Readonly<{ kind: 'everything' }>;

export type SinceChoice = Readonly<{ day: number; key: string; label: string }>;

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

/** Where the last connection's sync reached; else three months back */
export const defaultSince = (
  now: number,
  resumeFrom: number | null,
  zone = viewerTimeZone(),
) =>
  resumeFrom === null
    ? dayMoved(now, zone, (day) => subMonths(day, 3))
    : dayOf(resumeFrom, zone);

/**
 * The picker's quick days: a week, a month and three months back, and the
 * year's start; after linking again, the last sync's day leads instead of
 * the week
 */
export const sinceChoices = (
  now: number,
  resumeFrom: number | null,
  zone = viewerTimeZone(),
): ReadonlyArray<SinceChoice> => {
  const first: SinceChoice =
    resumeFrom === null
      ? {
          day: dayMoved(now, zone, (day) => subWeeks(day, 1)),
          key: '1w',
          label: '1 week ago',
        }
      : { day: dayOf(resumeFrom, zone), key: 'last', label: 'Last sync' };
  return [
    first,
    {
      day: dayMoved(now, zone, (day) => subMonths(day, 1)),
      key: '1m',
      label: '1 month ago',
    },
    {
      day: dayMoved(now, zone, (day) => subMonths(day, 3)),
      key: '3m',
      label: '3 months ago',
    },
    {
      day: dayMoved(now, zone, startOfYear),
      key: 'year',
      label: 'Start of the year',
    },
  ];
};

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
  if (scope.kind === 'everything') {
    if (everything) {
      return everything;
    }
    return total === null
      ? 'Your whole history, in one go.'
      : `All ${formatCount(total)} episodes in its history, in one go.`;
  }
  return resumeFrom !== null && scope.since === dayOf(resumeFrom, zone)
    ? 'Carries on from your last sync. Pick an earlier day to read further back.'
    : `From ${formatSinceDay(scope.since, zone)} to today.`;
};
