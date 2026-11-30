import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  addIsoWeeks,
  isoWeekOf,
  mondayOfIsoWeek,
  yearWeekIndex,
} from './isoWeek';
import { addDaysUtc, DAY_MS } from './time/utc';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

const year = fc.integer({ max: 2040, min: 2000 });

/** A day of `year` (`YYYY-MM-DD`), the first and last three days weighted up */
const dayOf = (of: number) =>
  fc
    .oneof(
      fc.integer({ max: 365, min: 0 }),
      fc.integer({ max: 2, min: 0 }),
      fc.integer({ max: 365, min: 362 }),
    )
    .map((offset) => addDaysUtc(`${of}-01-01`, offset))
    .filter((day) => day.startsWith(`${of}-`));

const ms = (day: string) => Date.parse(`${day}T00:00:00Z`);

describe('yearWeekIndex', () => {
  it('is 0 on 1 January and stays in 0..52', () => {
    fc.assert(
      fc.property(
        year.chain((of) => fc.tuple(fc.constant(of), dayOf(of))),
        ([of, day]) => {
          expect(yearWeekIndex(ms(`${of}-01-01`), of)).toBe(0);
          const index = yearWeekIndex(ms(day), of);
          expect(index).toBeGreaterThanOrEqual(0);
          expect(index).toBeLessThanOrEqual(52);
        },
      ),
      RUNS,
    );
  });

  it('never goes back as the year goes on, and gives one ISO week one index', () => {
    fc.assert(
      fc.property(
        year.chain((of) => fc.tuple(fc.constant(of), dayOf(of), dayOf(of))),
        ([of, a, b]) => {
          const [early, late] = a <= b ? [a, b] : [b, a];
          expect(yearWeekIndex(ms(early), of)).toBeLessThanOrEqual(
            yearWeekIndex(ms(late), of),
          );
          if (isoWeekOf(a) === isoWeekOf(b)) {
            expect(yearWeekIndex(ms(a), of)).toBe(yearWeekIndex(ms(b), of));
          }
        },
      ),
      RUNS,
    );
  });
});

describe('ISO weeks', () => {
  const day = year.chain(dayOf);

  it('puts a day in the week from its Monday', () => {
    fc.assert(
      fc.property(day, (date) => {
        const monday = mondayOfIsoWeek(isoWeekOf(date));
        expect(new Date(ms(monday)).getUTCDay()).toBe(1);
        expect(ms(monday)).toBeLessThanOrEqual(ms(date));
        expect(ms(date)).toBeLessThan(ms(monday) + 7 * DAY_MS);
        expect(isoWeekOf(monday)).toBe(isoWeekOf(date));
      }),
      RUNS,
    );
  });

  it('adds and takes away weeks without drifting', () => {
    fc.assert(
      fc.property(day, fc.integer({ max: 120, min: -120 }), (date, weeks) => {
        const week = isoWeekOf(date);
        expect(addIsoWeeks(addIsoWeeks(week, weeks), -weeks)).toBe(week);
        expect(
          (ms(mondayOfIsoWeek(addIsoWeeks(week, weeks))) -
            ms(mondayOfIsoWeek(week))) /
            (7 * DAY_MS),
        ).toBe(weeks);
      }),
      RUNS,
    );
  });
});
