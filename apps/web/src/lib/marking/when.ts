import type { MarkWhen } from '@tvseri.es/schemas';
import { instantIn, offsetIn, zonedParts } from '@tvseri.es/utils';

import { formatWhen } from '@/lib/format/when';

// No date library here: this module is in every page's first load (via
// `useMarking`), and the arithmetic below is a few wall-clock steps in the
// viewer's zone (`timeZone`, which the caller passes: `viewerTimeZone()` in a
// browser), with Date's own rules where the clocks skip or repeat a time.

/**
 * The date picker's answers: When (Just now, Yesterday, Last weekend,
 * On release day), Without a day (I don't remember, Skipped, Not watched) or a
 * picked day. `skip` and `unmark` aren't dates: `useMarking().setWhen` turns
 * them into a skip or an unmark.
 */
export type WhenChoice = Readonly<
  | { kind: 'now' }
  | { kind: 'yesterday' }
  | { kind: 'weekend' }
  | { kind: 'release' }
  | { kind: 'unknown' }
  | { kind: 'day'; day: Date }
>;

/** The same wall-clock time in the zone a calendar day earlier (DST-safe). */
const yesterdaySameTime = (now: number, timeZone: string) => {
  const { day, hour, minute, month, second, year } = zonedParts(now, timeZone);
  const millisecond = ((now % 1000) + 1000) % 1000;
  return instantIn(
    { day: day - 1, hour, millisecond, minute, month, second, year },
    timeZone,
  );
};

/** At 21:00 in the zone on that day, never later than `now`. */
const evening = (day: Date | number, now: number, timeZone: string) => {
  const { day: date, month, year } = zonedParts(+day, timeZone);
  return Math.min(
    instantIn({ day: date, hour: 21, month, year }, timeZone),
    now,
  );
};

/**
 * Saturday of the last weekend that is over: the Saturday before the most
 * recent Sunday strictly before today (Thu 12 Nov → Sat 7 Nov), as its
 * midnight in the zone.
 */
export function lastWeekend(now: number, timeZone: string): Date {
  const { day, month, weekday, year } = zonedParts(now, timeZone);
  // Monday is 0: Sunday is 6 days since Monday, 7 since the Sunday before
  const daysSinceSunday = weekday + 1;
  return new Date(
    instantIn({ day: day - daysSinceSunday - 1, month, year }, timeZone),
  );
}

/** The API's `MarkWhen` for a picker answer. */
export function toMarkWhen(
  choice: WhenChoice,
  now: number,
  timeZone: string,
): MarkWhen {
  switch (choice.kind) {
    case 'now':
      return { kind: 'now' };
    case 'yesterday':
      return { kind: 'date', watchedAt: yesterdaySameTime(now, timeZone) };
    case 'weekend':
      return {
        kind: 'date',
        watchedAt: evening(lastWeekend(now, timeZone), now, timeZone),
      };
    case 'release':
      return {
        kind: 'release',
        // minutes west, as `getTimezoneOffset()` has it (`0 -`: never -0)
        tzOffsetMinutes: 0 - offsetIn(now, timeZone),
      };
    case 'unknown':
      return { kind: 'unknown' };
    case 'day':
      return { kind: 'date', watchedAt: evening(choice.day, now, timeZone) };
  }
}

/** The toast's "when": "Just now", "Yesterday", "On release day", "Nov 7"… */
export function whenLabel(
  choice: WhenChoice,
  now: number,
  timeZone: string,
): string {
  switch (choice.kind) {
    case 'now':
      return 'Just now';
    case 'yesterday':
      return 'Yesterday';
    case 'weekend':
      return 'Last weekend';
    case 'release':
      return 'On release day';
    case 'unknown':
      return 'I don’t remember when';
    case 'day':
      return formatWhen(choice.day, now, { zone: timeZone });
  }
}
