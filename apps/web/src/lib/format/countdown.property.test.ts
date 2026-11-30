import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { countdownOf } from './countdown';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

const UNIT_ORDER = ['today', 'day', 'week', 'month'] as const;
const UNIT_DAYS = { day: 1, month: 30.44, week: 7 } as const;

describe('countdownOf', () => {
  it('is today on the day, else the nearest whole count of its unit, one or more', () => {
    fc.assert(
      fc.property(fc.integer({ max: 2000, min: -400 }), (days) => {
        const { count, unit } = countdownOf(days);
        expect(unit === 'today').toBe(days <= 0);
        if (unit === 'today') {
          expect(count).toBe(0);
          return;
        }
        expect(count).toBeGreaterThanOrEqual(1);
        // The nearest whole number of its unit (a month is 30.44 days)
        const unitDays = UNIT_DAYS[unit];
        expect(Math.abs(count * unitDays - days)).toBeLessThanOrEqual(
          unitDays / 2,
        );
      }),
      RUNS,
    );
  });

  it('counts in days under two weeks, weeks under 91 days, then months, never back', () => {
    fc.assert(
      fc.property(
        // Mostly around the steps at 14 and 91 days
        fc.oneof(
          fc.integer({ max: 120, min: 1 }),
          fc.integer({ max: 2000, min: 1 }),
        ),
        fc.integer({ max: 400, min: 0 }),
        (days, more) => {
          const { unit } = countdownOf(days);
          expect(unit).toBe(days < 14 ? 'day' : days < 91 ? 'week' : 'month');
          expect(
            UNIT_ORDER.indexOf(countdownOf(days + more).unit),
          ).toBeGreaterThanOrEqual(UNIT_ORDER.indexOf(unit));
        },
      ),
      RUNS,
    );
  });
});
