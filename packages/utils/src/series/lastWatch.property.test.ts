import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { lastWatchOf } from './lastWatch';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

/** Watches with specials, undated marks and episodes marked at one time */
const watches = fc.array(
  fc.record({
    dateUnknown: fc.oneof(
      { arbitrary: fc.constant(undefined), weight: 3 },
      fc.constant(true),
    ),
    episodeNumber: fc.integer({ max: 12, min: 1 }),
    seasonNumber: fc.integer({ max: 4, min: 0 }),
    watchedAt: fc.integer({ max: 6, min: 1 }),
  }),
);

const byCode = (
  a: Readonly<{ seasonNumber: number; episodeNumber: number }>,
  b: Readonly<{ seasonNumber: number; episodeNumber: number }>,
) => a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber;

describe('lastWatchOf', () => {
  it('is the newest dated regular watch, the highest episode at that moment', () => {
    fc.assert(
      fc.property(watches, (input) => {
        const regular = input.filter((watch) => watch.seasonNumber > 0);
        const dated = regular.filter((watch) => !watch.dateUnknown);
        const result = lastWatchOf(input);

        if (dated.length > 0) {
          const newest = Math.max(...dated.map((watch) => watch.watchedAt));
          const top = dated
            .filter((watch) => watch.watchedAt === newest)
            .sort(byCode)
            .at(-1)!;
          expect(result).toEqual({
            episodeNumber: top.episodeNumber,
            seasonNumber: top.seasonNumber,
            watchedAt: newest,
          });
        } else if (regular.length > 0) {
          const top = [...regular].sort(byCode).at(-1)!;
          expect(result).toEqual({
            episodeNumber: top.episodeNumber,
            seasonNumber: top.seasonNumber,
            watchedAt: null,
          });
        } else {
          expect(result).toBeNull();
        }
      }),
      RUNS,
    );
  });

  it('is the same in any order', () => {
    fc.assert(
      fc.property(
        watches.chain((input) =>
          fc.tuple(
            fc.constant(input),
            fc.shuffledSubarray(input, { minLength: input.length }),
          ),
        ),
        ([input, shuffled]) => {
          expect(lastWatchOf(shuffled)).toEqual(lastWatchOf(input));
        },
      ),
      RUNS,
    );
  });
});
