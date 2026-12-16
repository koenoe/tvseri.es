import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { nightLine } from '@/lib/stats/nightModel';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

/**
 * A run of a season in one night: the season's size and first number (33
 * for Naruto's S2), and the positions (1 = its first episode) watched
 */
const seasonRun = fc
  .record({
    first: fc.oneof(fc.constant(1), fc.integer({ max: 60, min: 2 })),
    size: fc.integer({ max: 24, min: 2 }),
  })
  .chain(({ first, size }) =>
    fc
      .tuple(
        fc.integer({ max: size, min: 1 }),
        fc.integer({ max: size, min: 1 }),
      )
      .map(([a, b]) => ({
        first,
        from: Math.min(a, b),
        size,
        to: Math.max(a, b),
      })),
  )
  .filter(({ from, to }) => to > from);

describe('nightLine', () => {
  it('describes a run by its positions in the season, not its episode numbers', () => {
    fc.assert(
      fc.property(seasonRun, ({ first, from, size, to }) => {
        const items = Array.from({ length: to - from + 1 }, (_, index) => ({
          episodeNumber: first + from - 1 + index,
          seasonNumber: 2,
          seriesId: 1,
          slug: 'show',
          title: 'Show',
        }));
        // Season 1 is there too, so the night is never the whole show
        const seasons = [
          { episodes: first > 1 ? first - 1 : 8, number: 1 },
          { episodes: size, firstEpisodeNumber: first, number: 2 },
        ];
        const count = to - from + 1;
        const expected =
          from === 1 && to === size
            ? 'All of season 2'
            : to === size && from * 2 > size
              ? 'The back half of season 2'
              : from === 1 && to * 2 <= size
                ? 'The first half of season 2'
                : `${count} episodes of season 2`;
        expect(nightLine(items, seasons)).toBe(expected);
      }),
      RUNS,
    );
  });

  it('only counts a run with a gap in it, even one from the first to the last episode', () => {
    fc.assert(
      fc.property(
        seasonRun.filter(({ from, to }) => to - from >= 2),
        fc.nat(),
        ({ first, from, size, to }, pick) => {
          const skipped = from + 1 + (pick % (to - from - 1));
          const items = Array.from({ length: to - from + 1 }, (_, index) => ({
            episodeNumber: first + from - 1 + index,
            seasonNumber: 2,
            seriesId: 1,
            slug: 'show',
            title: 'Show',
          })).filter((item) => item.episodeNumber !== first + skipped - 1);
          const seasons = [
            { episodes: 8, number: 1 },
            { episodes: size, firstEpisodeNumber: first, number: 2 },
          ];
          expect(nightLine(items, seasons)).toBe(
            `${items.length} episodes of season 2`,
          );
        },
      ),
      RUNS,
    );
  });

  it('calls a night with every episode of every season the whole series, numbered on or not', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ max: 8, min: 1 }), {
          maxLength: 4,
          minLength: 1,
        }),
        fc.boolean(),
        fc.boolean(),
        (sizes, numberedOn, missOne) => {
          // Numbered on: each season goes on from the one before (S2 = E9…)
          const seasons = sizes.map((episodes, index) => ({
            episodes,
            firstEpisodeNumber: numberedOn
              ? 1 + sizes.slice(0, index).reduce((sum, size) => sum + size, 0)
              : 1,
            number: index + 1,
          }));
          const items = seasons
            .flatMap((season) =>
              Array.from({ length: season.episodes }, (_, index) => ({
                episodeNumber: season.firstEpisodeNumber + index,
                seasonNumber: season.number,
                seriesId: 1,
                slug: 'show',
                title: 'Show',
              })),
            )
            .slice(missOne ? 1 : 0);
          expect(nightLine(items, seasons) === 'The whole series').toBe(
            !missOne,
          );
        },
      ),
      RUNS,
    );
  });
});
