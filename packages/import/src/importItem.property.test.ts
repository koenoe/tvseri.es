import type { Episode, TvSeries, WatchProvider } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { importItemOf, toImportItem } from './importItem';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const NOW = Date.UTC(2026, 10, 30, 12);

const episode = fc
  .record({
    airDate: fc.option(fc.constant('2024-01-01'), { nil: undefined }),
    episodeNumber: fc.integer({ max: 99, min: 1 }),
    // TMDB's runtime: missing, zero, negative junk or a feature-length special
    runtime: fc.option(
      fc.oneof(
        fc.integer({ max: 5000, min: -100 }),
        fc.double({ max: 1e6, min: -1e6, noNaN: true }),
      ),
      { nil: undefined },
    ),
    // TMDB's own season of the episode: the item takes the one it was matched in
    seasonNumber: fc.integer({ max: 20, min: 0 }),
    stillPath: fc.option(fc.constantFrom('', '/still.jpg'), { nil: undefined }),
    title: fc.option(fc.constantFrom('', 'Pilot'), { nil: undefined }),
  })
  .map((fields) => fields as unknown as Episode);

const tvSeries = fc.constant({
  id: 1396,
  posterImage: '',
  posterPath: '/bb.jpg',
  slug: 'breaking-bad',
  title: 'Breaking Bad',
} as Pick<TvSeries, 'id' | 'posterImage' | 'posterPath' | 'slug' | 'title'>);

const watchedAt = fc.option(
  fc.integer({ max: NOW, min: Date.UTC(2000, 0, 1) }),
);

const checkItem = (
  item: ReturnType<typeof toImportItem>,
  at: number | null,
  ep: Episode,
  seasonNumber: number,
) => {
  // Ids and numbers only: the API names the series and episode from TMDB
  expect(Object.keys(item.episode).sort()).toEqual([
    'episodeNumber',
    'runtime',
    'seasonNumber',
  ]);
  expect(item.episode).toMatchObject({
    episodeNumber: ep.episodeNumber,
    seasonNumber,
  });
  expect(item.tvSeries).toEqual({ id: 1396 });
  expect(item.dateUnknown === true).toBe(at === null);
  expect(item.watchedAt).toBe(at ?? NOW);
  expect(item.episode.runtime).toBeGreaterThanOrEqual(0);
  expect(item.episode.runtime).toBeLessThanOrEqual(1440);
};

describe('import-12: an import item stays inside the API schema', () => {
  it('toImportItem: unknown date exactly when there is none, runtime in a day, ids only', () => {
    fc.assert(
      fc.property(
        episode,
        tvSeries,
        watchedAt,
        fc.option(
          fc.constant({
            id: 8,
            logo: '',
            logoPath: '/n.jpg',
            name: 'Netflix',
          } satisfies WatchProvider),
        ),
        fc.integer({ max: 20, min: 0 }),
        (ep, series, at, provider, seasonNumber) => {
          const item = toImportItem(
            {
              episode: ep,
              seasonNumber,
              tvSeries: series,
              watchedAt: at,
              watchProvider: provider,
            },
            NOW,
          );
          checkItem(item, at, ep, seasonNumber);
          expect(item.watchProvider).toEqual(provider && { id: 8 });
        },
      ),
    );
  });

  it('importItemOf names no provider', () => {
    fc.assert(
      fc.property(episode, tvSeries, watchedAt, (ep, series, at) => {
        const item = importItemOf(
          {
            episode: ep,
            kind: 'matched',
            seasonNumber: 1,
            tvSeries: series as TvSeries,
          },
          at,
          NOW,
        );
        checkItem(item, at, ep, 1);
        expect(item.watchProvider).toBeNull();
      }),
    );
  });
});
