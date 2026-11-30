import { yearWeekIndex } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { weekIndexAt } from './weeks';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

describe('weekIndexAt', () => {
  it('is the API’s week of a local day within the year, -1 outside it', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 2040, min: 2000 }),
        // Any day near the year, the days either side of its ends weighted up
        fc.oneof(
          fc.integer({ max: 380, min: -14 }),
          fc.integer({ max: 1, min: -1 }),
          fc.integer({ max: 367, min: 363 }),
        ),
        (year, offset) => {
          // A local day as the API places it: UTC midnight that names it
          const ms = Date.UTC(year, 0, 1 + offset);
          const inYear = new Date(ms).getUTCFullYear() === year;
          expect(weekIndexAt(ms, year)).toBe(
            inYear ? yearWeekIndex(ms, year) : -1,
          );
        },
      ),
      RUNS,
    );
  });
});
