import type { SeriesFacts, TvSeries } from '@tvseri.es/schemas';
import { isServiceNetwork } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { episodesOut, mostPopularDrawable, servicesFirst } from './weekRelease';

const NOW = Date.parse('2026-11-14T10:00:00Z');

const pathArb = fc.constantFrom('', 'https://image.tmdb.org/t/p/w500/a.jpg');

const draftsArb = fc
  .uniqueArray(
    fc.record({
      backdropImage: pathArb,
      id: fc.integer({ max: 999, min: 1 }),
      popularity: fc.integer({ max: 50, min: 0 }),
      posterImage: pathArb,
    }),
    { maxLength: 40, selector: ({ id }) => id },
  )
  .map((list) => list.map((series) => ({ series: series as TvSeries })));

describe('mostPopularDrawable (properties)', () => {
  it('New this week is short only when the week is: art counts before the cut, and no series left out is more popular (home-33)', () => {
    fc.assert(
      fc.property(draftsArb, (drafts) => {
        const kept = mostPopularDrawable(drafts, 12);
        const drawable = drafts.filter(
          ({ series }) => series.backdropImage && series.posterImage,
        );
        expect(kept).toHaveLength(Math.min(12, drawable.length));
        expect(kept.every((each) => drawable.includes(each))).toBe(true);
        const least = Math.min(...kept.map(({ series }) => series.popularity));
        for (const each of drawable) {
          if (!kept.includes(each)) {
            expect(each.series.popularity).toBeLessThanOrEqual(least);
          }
        }
      }),
    );
  });
});

describe('servicesFirst (properties)', () => {
  it('New this week has the same series, those on a streaming service first, each part in the order it came (home-34)', () => {
    const releases = fc.array(
      fc.record({
        network: fc.option(
          fc.constantFrom('Netflix', 'CCTV-8', 'Peacock', 'Youku', 'HBO'),
          { nil: undefined },
        ),
        place: fc.integer(),
      }),
      { maxLength: 12 },
    );
    fc.assert(
      fc.property(releases, (list) => {
        const isOnService = ({ network }: (typeof list)[number]) =>
          isServiceNetwork(network ?? '');
        const ordered = servicesFirst(list);
        expect(ordered).toEqual([
          ...list.filter(isOnService),
          ...list.filter((each) => !isOnService(each)),
        ]);
      }),
    );
  });
});

type CountFacts = Parameters<typeof episodesOut>[0];

const episode = (
  seasonNumber: number,
  episodeNumber: number,
  airDate: string,
): SeriesFacts['lastEpisodeToAir'] => ({
  airDate,
  episodeNumber,
  episodeType: undefined,
  runtime: null,
  seasonNumber,
});

const factsOf = (fields: Partial<CountFacts>): CountFacts => ({
  lastEpisodeToAir: null,
  nextEpisodeToAir: null,
  seasons: [],
  status: 'Returning Series',
  ...fields,
});

const seasonOf = (
  seasonNumber: number,
  episodeCount: number,
  airDate = '2026-11-10',
  firstEpisodeNumber = 1,
) => ({ airDate, episodeCount, firstEpisodeNumber, seasonNumber });

describe('episodesOut (properties)', () => {
  it('how much is out counts within the season that premiered, wherever TMDB numbers it from, never the series (home-35)', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 12, min: 1 }),
        fc.integer({ max: 40, min: 1 }),
        fc.integer({ max: 40, min: 1 }),
        fc.integer({ max: 200, min: 1 }),
        (seasonNumber, total, aired, first) => {
          const out = Math.min(aired, total);
          const earlier = Array.from({ length: seasonNumber - 1 }, (_, index) =>
            seasonOf(index + 1, 10, '2020-01-01'),
          );
          const facts = factsOf({
            lastEpisodeToAir: episode(
              seasonNumber,
              first + out - 1,
              '2026-11-12',
            ),
            seasons: [
              ...earlier,
              seasonOf(seasonNumber, total, '2026-11-10', first),
            ],
          });
          expect(episodesOut(facts, seasonNumber, NOW)).toEqual({ out, total });
        },
      ),
    );
  });

  it('says nothing without the last episode, when it is another season’s, or without a count', () => {
    const seasons = [seasonOf(1, 10, '2020-01-01'), seasonOf(2, 8)];
    const none = [
      factsOf({ seasons }),
      factsOf({ lastEpisodeToAir: episode(1, 10, '2020-03-01'), seasons }),
      factsOf({ lastEpisodeToAir: episode(0, 1, '2026-11-12'), seasons }),
      factsOf({
        lastEpisodeToAir: episode(2, 1, '2026-11-10'),
        seasons: [seasonOf(2, 0)],
      }),
      factsOf({ lastEpisodeToAir: episode(2, 1, '2026-11-10') }),
    ];
    for (const facts of none) {
      expect(episodesOut(facts, 2, NOW)).toBeUndefined();
    }
  });

  it('counts an episode that aired since TMDB named the last one', () => {
    const facts = factsOf({
      lastEpisodeToAir: episode(1, 2, '2026-11-07'),
      nextEpisodeToAir: episode(1, 3, '2026-11-14'),
      seasons: [seasonOf(1, 8, '2026-11-07')],
    });
    expect(episodesOut(facts, 1, NOW)).toEqual({ out: 3, total: 8 });
  });
});
