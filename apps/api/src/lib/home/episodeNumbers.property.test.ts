import { episodeNumbersOf } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { episodeKindOf } from '@/lib/episodeKind';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

/**
 * A show's regular seasons as TMDB numbers them: each season from 1, or
 * on across seasons (Naruto Shippuden S2 = E33…E53). Each season's real
 * episode numbers are the oracle.
 */
const aShow = fc
  .record({
    counts: fc.array(fc.integer({ max: 30, min: 1 }), {
      maxLength: 6,
      minLength: 1,
    }),
    numberedOn: fc.boolean(),
  })
  .map(({ counts, numberedOn }) => {
    let next = 1;
    return counts.map((episodeCount, index) => {
      const first = numberedOn ? next : 1;
      next = first + episodeCount;
      return {
        episodeCount,
        // TMDB says where a season starts only when it isn't 1
        firstEpisodeNumber: first === 1 ? undefined : first,
        real: Array.from({ length: episodeCount }, (_, i) => first + i),
        seasonNumber: index + 1,
      };
    });
  });

describe('a season counts by its real episode numbers (home-30)', () => {
  it('the stills ask only for episodes the season has, its first ones in order', () => {
    fc.assert(
      fc.property(aShow, fc.nat(), fc.nat(40), (seasons, pick, asked) => {
        const season = seasons[pick % seasons.length]!;
        const count = Math.min(asked, season.episodeCount);
        expect(episodeNumbersOf(season, count)).toEqual(
          season.real.slice(0, count),
        );
      }),
      RUNS,
    );
  });

  it('a premiere is a season’s first real episode, a finale its last (of more than one)', () => {
    fc.assert(
      fc.property(aShow, fc.nat(), fc.nat(), (seasons, pick, at) => {
        const season = seasons[pick % seasons.length]!;
        const index = at % season.episodeCount;
        const kind = episodeKindOf(
          {
            episodeNumber: season.real[index]!,
            seasonNumber: season.seasonNumber,
          },
          seasons,
        );
        const expected =
          index === 0
            ? 'season-premiere'
            : index === season.episodeCount - 1
              ? 'season-finale'
              : 'episode';
        expect(kind).toBe(expected);
      }),
      RUNS,
    );
  });
});
