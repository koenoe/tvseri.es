import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { hasStatsPage, nextUtcYear, parseStatsYear } from './statsYear';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

/** The years the API's YearParamSchema takes (apps/api/src/utils/params.ts) */
const API_FIRST_YEAR = 2000;
const API_LAST_YEAR = 2100;

const now = fc
  .integer({ max: Date.UTC(2099, 0, 1), min: Date.UTC(2000, 0, 1) })
  .map((ms) => new Date(ms));

describe('hasStatsPage', () => {
  it('only names years the API takes, 2000 to next year in UTC', () => {
    fc.assert(
      fc.property(
        now.chain((at) =>
          fc.tuple(
            fc.constant(at),
            // Any year, or one beside an edge: 2000, or next year in UTC
            fc.oneof(
              fc.integer({ max: 2200, min: 1900 }),
              fc.integer({ max: 2001, min: 1999 }),
              fc
                .integer({ max: 2, min: 0 })
                .map((step) => at.getUTCFullYear() + step),
            ),
          ),
        ),
        ([at, year]) => {
          const lastYear = nextUtcYear(at);
          const page = hasStatsPage(year, lastYear);
          expect(page).toBe(year >= 2000 && year <= at.getUTCFullYear() + 1);
          if (page) {
            expect(year).toBeGreaterThanOrEqual(API_FIRST_YEAR);
            expect(year).toBeLessThanOrEqual(API_LAST_YEAR);
          }
          expect(parseStatsYear(String(year), lastYear)).toBe(
            page ? year : null,
          );
        },
      ),
      RUNS,
    );
  });
});
