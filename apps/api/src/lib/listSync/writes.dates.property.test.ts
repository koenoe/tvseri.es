import { lastWatchOf } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { listPlaceOf } from './writes';

/** A show's watches: specials, undated marks and episodes marked at once */
const watches = fc.array(
  fc.record({
    dateUnknown: fc.oneof(
      { arbitrary: fc.constant(undefined), weight: 3 },
      fc.constant(true),
    ),
    episodeNumber: fc.integer({ max: 10, min: 1 }),
    seasonNumber: fc.integer({ max: 3, min: 0 }),
    watchedAt: fc.integer({ max: 20, min: 1 }),
  }),
);

describe('listPlaceOf', () => {
  it('places a show at its newest dated regular watch, never a special or an undated mark', () => {
    fc.assert(
      fc.property(watches, (input) => {
        const dated = input.filter(
          (watch) => watch.seasonNumber > 0 && !watch.dateUnknown,
        );
        const regular = input.filter((watch) => watch.seasonNumber > 0);
        const place = listPlaceOf(input);
        if (dated.length > 0) {
          expect(place).toBe(
            Math.max(...dated.map((watch) => watch.watchedAt)),
          );
          expect(place).toBe(lastWatchOf(input)?.watchedAt);
        } else if (regular.length > 0) {
          expect(place).toBe(
            Math.max(...regular.map((watch) => watch.watchedAt)),
          );
        } else {
          expect(place).toBeNull();
        }
      }),
      { numRuns: 300, seed: 20261130 },
    );
  });
});
