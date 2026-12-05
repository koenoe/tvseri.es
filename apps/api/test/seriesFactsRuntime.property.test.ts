import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { getSeriesFacts } from '@/lib/seriesFacts';
import { fakeShow } from './fixtures/tmdb';

/**
 * Past bug 7ce6abf38: a show's length was one runtime times the episode
 * count, so one long finale stretched every episode (The Wire read 94 hours
 * for its 60).
 */

fc.configureGlobal({ seed: 20261205 });

const runtimeArb = fc.integer({ max: 150, min: 1 });

const seasonArb = fc.array(runtimeArb, { maxLength: 8, minLength: 1 });

let nextId = 9000;

describe('series facts runtime (property)', () => {
  it('facts-1: a show’s total length is the sum of its regular episodes’ own runtimes, however they vary, specials left out', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(seasonArb, { maxLength: 4, minLength: 1 }),
        fc.option(seasonArb, { nil: undefined }),
        fc.constantFrom(1, 2014),
        fc.boolean(),
        async (seasons, specials, firstSeason, numberedOn) => {
          nextId += 1;
          // TMDB's details name no episode numbers per season: numbering on
          // is read from the last episode lying past its season's count by
          // more than a running season's lag (firstEpisodeNumbers, 3)
          const before = seasons.slice(0, -1).flat().length;
          fakeShow({
            firstSeason,
            id: nextId,
            numberedOn: numberedOn && before > 3,
            seasons: seasons.map((runtimes, index) => ({
              airDate: `${2001 + index * 2}-01-01`,
              episodes: runtimes.length,
              runtimes,
            })),
            ...(specials && {
              specials: {
                airDate: '2000-01-01',
                episodes: specials.length,
                runtimes: specials,
              },
            }),
          });
          const facts = (await getSeriesFacts([nextId])).get(nextId);
          const total = seasons.flat().reduce((sum, minutes) => sum + minutes);
          expect(facts?.totalRuntime).toBe(total);
        },
      ),
      { numRuns: 60 },
    );
  });
});
