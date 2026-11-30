import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  addDaysUtc,
  DAY_MS,
  daysBetweenUtc,
  startOfDayUtc,
  todayUtc,
} from './utc';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

const instant = fc.integer({
  max: Date.UTC(2040, 0, 1),
  min: Date.UTC(2000, 0, 1),
});
const day = instant.map((ms) => todayUtc(ms));
const days = fc.integer({ max: 2000, min: -2000 });

describe('UTC days', () => {
  it('adds days and counts them back', () => {
    fc.assert(
      fc.property(day, days, (date, n) => {
        expect(addDaysUtc(addDaysUtc(date, n), -n)).toBe(date);
        expect(daysBetweenUtc(date, addDaysUtc(date, n))).toBe(n);
      }),
      RUNS,
    );
  });

  it('starts a moment’s day at UTC midnight before it', () => {
    fc.assert(
      fc.property(instant, (ms) => {
        const start = startOfDayUtc(ms);
        expect(start).toBeLessThanOrEqual(ms);
        expect(ms).toBeLessThan(start + DAY_MS);
        expect(new Date(start).toISOString()).toBe(
          `${todayUtc(ms)}T00:00:00.000Z`,
        );
      }),
      RUNS,
    );
  });
});
