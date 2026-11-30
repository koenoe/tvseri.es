import { zonedParts } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { dayMonth, dayMonthYear } from './date';
import { SHORT_WEEKDAYS } from './months';
import { formatWhen } from './when';

const RUNS = { numRuns: 300, seed: 20261130 } as const;
const DAY = 86_400_000;

const now = fc.integer({
  max: Date.UTC(2035, 0, 1),
  min: Date.UTC(2005, 0, 1),
});
const zone = fc.constantFrom(
  'UTC',
  'Europe/London',
  'America/New_York',
  'Pacific/Auckland',
  'America/Santiago',
);

/** The calendar day of a moment in a zone, as a day number and its parts */
const dayIn = (ms: number, timeZone: string) => {
  const { day, month, year } = zonedParts(ms, timeZone);
  return {
    day,
    month: month - 1,
    number: Date.UTC(year, month - 1, day) / DAY,
    year,
  };
};

describe('formatWhen', () => {
  it('walks Today, Yesterday, a weekday, a day this year, a day with its year', () => {
    fc.assert(
      fc.property(
        now,
        // Mostly within the last week or two, sometimes years back
        fc.oneof(
          fc.integer({ max: 14 * DAY, min: 0 }),
          fc.integer({ max: 4000 * DAY, min: 0 }),
        ),
        zone,
        (at, ago, timeZone) => {
          const then = at - ago;
          const today = dayIn(at, timeZone);
          const day = dayIn(then, timeZone);
          const diff = today.number - day.number;
          const weekday = new Date(day.number * DAY).getUTCDay();
          const expected =
            diff === 0
              ? 'Today'
              : diff === 1
                ? 'Yesterday'
                : diff < 7
                  ? SHORT_WEEKDAYS[weekday]
                  : day.year === today.year
                    ? dayMonth(day)
                    : dayMonthYear(day);
          expect(formatWhen(then, at, { zone: timeZone })).toBe(expected);
        },
      ),
      RUNS,
    );
  });

  it('reads both days in UTC by default, the API’s days', () => {
    fc.assert(
      fc.property(now, fc.integer({ max: 30 * DAY, min: 0 }), (at, ago) => {
        expect(formatWhen(at - ago, at)).toBe(
          formatWhen(at - ago, at, { zone: 'UTC' }),
        );
      }),
      RUNS,
    );
  });
});
