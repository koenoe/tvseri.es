import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { resolveSeasonMinutes } from './minutesFor';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

/** A season numbered from `first` (33 for Naruto's S2) with known runtimes */
const numberedSeason = fc
  .record({
    count: fc.integer({ max: 20, min: 0 }),
    first: fc.integer({ max: 60, min: 1 }),
  })
  .chain(({ count, first }) =>
    fc.record({
      count: fc.constant(count),
      first: fc.constant(first),
      minutes: fc.array(fc.integer({ max: 90, min: 1 }), {
        maxLength: count,
        minLength: count,
      }),
    }),
  );

describe('resolveSeasonMinutes', () => {
  it('puts each episode’s minutes at its own number, the season’s first number on', () => {
    fc.assert(
      fc.property(numberedSeason, ({ count, first, minutes }) => {
        // Runtimes are indexed by episode number − 1
        const runtimes = {
          2: [...Array<number>(first - 1).fill(0), ...minutes],
        };
        const resolved = resolveSeasonMinutes(runtimes, 2, count, null, first);
        expect(resolved).toHaveLength(first - 1 + count);
        expect(resolved.slice(0, first - 1).every((value) => value === 0)).toBe(
          true,
        );
        minutes.forEach((value, position) => {
          expect(resolved[first - 1 + position]).toBe(value);
        });
      }),
      RUNS,
    );
  });

  it('fills an unknown runtime with the season’s mean, else the series’ average, else 0', () => {
    fc.assert(
      fc.property(
        fc.array(fc.oneof(fc.constant(0), fc.integer({ max: 90, min: 1 })), {
          maxLength: 12,
        }),
        fc.integer({ max: 4, min: 0 }),
        fc.option(fc.integer({ max: 90, min: 0 }), { nil: null }),
        (known, extra, seriesAverage) => {
          const count = known.length + extra;
          const resolved = resolveSeasonMinutes(
            { 1: known },
            1,
            count,
            seriesAverage,
          );
          const listed = known.filter((value) => value > 0);
          const mean =
            listed.length > 0
              ? Math.round(
                  listed.reduce((sum, value) => sum + value, 0) / listed.length,
                )
              : null;
          const fallback = mean ?? (seriesAverage || 0);
          expect(resolved).toEqual(
            Array.from({ length: count }, (_, index) =>
              (known[index] ?? 0) > 0 ? known[index] : fallback,
            ),
          );
        },
      ),
      RUNS,
    );
  });
});
