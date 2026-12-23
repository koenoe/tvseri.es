import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { yearWeekIndex } from './isoWeek';
import { addDaysUtc } from './time/utc';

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

/** The Monday on or before a day: two days share one when their ISO week is the same */
const mondayOf = (day: string) =>
  addDaysUtc(day, -((new Date(ms(day)).getUTCDay() + 6) % 7));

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
          if (mondayOf(a) === mondayOf(b)) {
            expect(yearWeekIndex(ms(a), of)).toBe(yearWeekIndex(ms(b), of));
          }
        },
      ),
      RUNS,
    );
  });
});
