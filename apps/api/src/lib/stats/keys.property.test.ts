import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { SEED } from './arbitraries';
import {
  buildStatsCacheKey,
  getStatsInvalidationKeys,
  type StatsCacheKey,
} from './keys';

/** Every per-year segment the Stats routes cache (routes/user/stats.ts) */
const PER_YEAR: ReadonlyArray<StatsCacheKey> = [
  'countries',
  'daily',
  'favorites-count',
  'finished',
  'genres',
  'metrics',
  'new-or-back',
  'providers',
  'shows',
  'spotlight',
  'watched-series',
  'weekly',
  'when',
];

const userId = fc.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/);
const year = fc.integer({ max: 2100, min: 2000 });

describe('getStatsInvalidationKeys', () => {
  it('clears the key every read of a year uses, and the all-time key', () => {
    fc.assert(
      fc.property(userId, year, (user, of) => {
        const cleared = getStatsInvalidationKeys(user, of);
        for (const key of PER_YEAR) {
          expect(cleared).toContain(buildStatsCacheKey(user, of, key));
        }
        expect(cleared).toContain(buildStatsCacheKey(user, 0, 'all-time'));
        expect(cleared).toHaveLength(PER_YEAR.length + 1);
      }),
      { numRuns: 100, seed: SEED },
    );
  });

  it('never clears another user’s or another year’s keys', () => {
    fc.assert(
      fc.property(userId, userId, year, year, (a, b, x, y) => {
        fc.pre(a !== b || x !== y);
        const other = new Set(getStatsInvalidationKeys(b, y));
        const shared = getStatsInvalidationKeys(a, x).filter((key) =>
          other.has(key),
        );
        expect(shared).toEqual(
          a === b ? [buildStatsCacheKey(a, 0, 'all-time')] : [],
        );
      }),
      { numRuns: 100, seed: SEED },
    );
  });

  it('never reads a key cached before a segment counted in the user’s zone', () => {
    // These answers gained `timeZone` (and their days moved to the user's
    // zone): an unversioned key would serve a UTC answer cached before that
    fc.assert(
      fc.property(
        userId,
        year,
        fc.constantFrom<StatsCacheKey>('daily', 'when', 'all-time'),
        (user, of, key) => {
          expect(buildStatsCacheKey(user, of, key)).not.toBe(
            `stats:${user}:${of}:${key}`,
          );
        },
      ),
      { numRuns: 100, seed: SEED },
    );
  });
});
