import type { Season, TvSeries } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { type Catalog, createEpisodeMatcher } from './matcher';
import { primeRow } from './primeRow';

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

/** TMDB's whole season 5: twenty episodes with names nothing else shares */
const NAMES = [
  'Alpha Dawn',
  'Bravo Ridge',
  'Charlie Gate',
  'Delta Shore',
  'Echo Vale',
  'Foxtrot Keep',
  'Golf Harbour',
  'Hotel Spire',
  'India Marsh',
  'Juliet Fen',
  'Kilo Crest',
  'Lima Hollow',
  'Mike Tarn',
  'November Moor',
  'Oscar Weald',
  'Papa Brook',
  'Quebec Cove',
  'Romeo Heath',
  'Sierra Combe',
  'Tango Ness',
];

const series = {
  firstAirDate: '2013-01-01',
  id: 7,
  numberOfSeasons: 5,
  posterImage: '',
  posterPath: '/7.jpg',
  releaseYear: '2013',
  seasons: [{ seasonNumber: 5 }],
  slug: '7-vikings',
  title: 'Vikings',
} as unknown as TvSeries;

const season = {
  episodes: NAMES.map((title, at) => ({
    airDate: '2017-01-01',
    description: '',
    episodeNumber: at + 1,
    hasAired: true,
    id: 5000 + at,
    runtime: 45,
    seasonNumber: 5,
    stillImage: '',
    stillPath: '',
    title,
  })),
  seasonNumber: 5,
} as unknown as Season;

const catalog: Catalog = {
  getSeason: async (_id, seasonNumber) => (seasonNumber === 5 ? season : null),
  getTvSeries: async (id) => (id === 7 ? series : null),
  searchTvSeries: async () => [series],
};

describe('a split season’s episode (property)', () => {
  it('is matched by its name in a later part, never by its number within the part', async () => {
    const { match } = createEpisodeMatcher(catalog);
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 4, min: 1 }),
        fc.integer({ max: 10, min: 1 }),
        fc.option(fc.integer({ max: 19, min: 0 }), { nil: null }),
        async (part, number, named) => {
          const name = named === null ? '' : (NAMES[named] as string);
          const text = name
            ? `Episode ${number}: ${name}`
            : `Episode ${number}`;
          const row = primeRow(
            { part, season: 5, show: 'Vikings' },
            text,
            0,
            Date.parse('2026-01-01'),
          );
          expect(row).not.toBeNull();
          const result = await match(row as NonNullable<typeof row>);
          if (part === 1) {
            expect(result.kind).toBe('matched');
            if (result.kind === 'matched') {
              expect(result.episode.episodeNumber).toBe(number);
            }
          } else if (named === null) {
            // Nothing to find it by: the review list's
            expect(result.kind).not.toBe('matched');
          } else {
            expect(result.kind).toBe('matched');
            if (result.kind === 'matched') {
              expect(result.episode.episodeNumber).toBe(named + 1);
            }
          }
        },
      ),
    );
  });
});
