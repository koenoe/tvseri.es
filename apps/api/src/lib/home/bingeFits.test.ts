import type { SeriesFacts } from '@tvseri.es/schemas';
import { analyzeShow } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { EMPTY_PREFS } from '@/lib/db/prefs';

import { everyonesFits, membersFits, restOfSeason } from './bingeFits';

/** Seam: which wall a series, its first season or the rest of one goes on */

const NOW = Date.parse('2026-12-23T12:00:00Z');

const factsOf = (
  seasons: ReadonlyArray<number>,
  minutesAnEpisode: number,
  extra: Partial<SeriesFacts> = {},
): SeriesFacts => {
  const episodes = seasons.reduce((sum, count) => sum + count, 0);
  return {
    backdropPath: '/b.jpg',
    episodeRuntime: minutesAnEpisode,
    firstAirDate: '2010-01-01',
    genreIds: [18],
    id: 1,
    imdbId: null,
    lastAirDate: '2019-05-01',
    lastEpisodeToAir: {
      airDate: '2019-05-01',
      episodeNumber: seasons.at(-1) ?? 1,
      runtime: minutesAnEpisode,
      seasonNumber: seasons.length,
    },
    networks: [],
    nextEpisodeToAir: null,
    numberOfEpisodes: episodes,
    originalLanguage: 'en',
    originCountries: ['US'],
    popularity: 1,
    posterPath: '/p.jpg',
    seasons: seasons.map((episodeCount, index) => ({
      airDate: `${2010 + index}-01-01`,
      episodeCount,
      seasonNumber: index + 1,
    })),
    slug: 'series',
    status: 'Ended',
    title: 'Series',
    totalRuntime: episodes * minutesAnEpisode,
    type: 'Scripted',
    voteAverage: 8.5,
    voteCount: 9000,
    ...extra,
  };
};

const walls = (fits: ReturnType<typeof everyonesFits>) =>
  Object.fromEntries(fits.map(({ fit, key }) => [key, fit]));

describe('everyonesFits', () => {
  it('a series that is over: all of it on a long wall, its first season on a short one', () => {
    // 60 episodes of an hour; season 1 has 6 of them
    expect(walls(everyonesFits(factsOf([6, 14, 20, 20], 60), NOW))).toEqual({
      season: {
        covers: { kind: 'series', seasons: 4 },
        episodes: 60,
        minutes: 3600,
        own: null,
      },
      weekend: {
        covers: { kind: 'season', season: 1 },
        episodes: 6,
        minutes: 360,
        own: null,
      },
    });
  });

  it('a series of one season is that season', () => {
    expect(everyonesFits(factsOf([5], 65), NOW)).toEqual([
      {
        fit: {
          covers: { kind: 'season', season: 1 },
          episodes: 5,
          minutes: 325,
          own: null,
        },
        key: 'weekend',
      },
    ]);
  });

  it('a series still running gives its first season only', () => {
    const running = factsOf([8, 12, 20], 60, { status: 'Returning Series' });
    expect(Object.keys(walls(everyonesFits(running, NOW)))).toEqual([
      'weekend',
    ]);
  });

  it('a first season still airing is on no wall', () => {
    const airing = factsOf([8], 60, {
      lastEpisodeToAir: {
        airDate: '2026-12-20',
        episodeNumber: 3,
        runtime: 60,
        seasonNumber: 1,
      },
      nextEpisodeToAir: {
        airDate: '2026-12-27',
        episodeNumber: 4,
        runtime: 60,
        seasonNumber: 1,
      },
      seasons: [{ airDate: '2026-12-06', episodeCount: 8, seasonNumber: 1 }],
      status: 'Returning Series',
    });
    expect(everyonesFits(airing, NOW)).toEqual([]);
  });

  it('a length between two walls, or one TMDB doesn’t give, is on neither', () => {
    expect(everyonesFits(factsOf([15], 60), NOW)).toEqual([]);
    expect(
      everyonesFits(factsOf([5], 65, { totalRuntime: null }), NOW),
    ).toEqual([]);
  });
});

describe('membersFits', () => {
  it('puts a saved series on the first wall long enough: theirs is never too short', () => {
    expect(walls(membersFits(factsOf([15], 60), NOW))).toEqual({
      month: {
        covers: { kind: 'season', season: 1 },
        episodes: 15,
        minutes: 900,
        own: 'watchlist',
      },
    });
  });

  it('leaves out what no wall is long enough for', () => {
    expect(membersFits(factsOf(Array(20).fill(24), 45), NOW)).toEqual([
      expect.objectContaining({
        fit: expect.objectContaining({
          covers: { kind: 'season', season: 1 },
        }),
      }),
    ]);
  });
});

describe('restOfSeason', () => {
  const stateOf = (facts: SeriesFacts, seen: number) =>
    analyzeShow(
      {
        facts,
        prefs: EMPTY_PREFS,
        watched: Array.from({ length: seen }, (_, index) => ({
          episodeNumber: index + 1,
          seasonNumber: 1,
          watchedAt: NOW - 1000 + index,
        })),
      },
      NOW,
    );

  it('is what is left of the season they are in', () => {
    expect(restOfSeason(stateOf(factsOf([8, 8], 30), 5))).toEqual({
      fit: {
        covers: { kind: 'rest', season: 1 },
        episodes: 3,
        minutes: 90,
        own: 'watching',
      },
      key: 'tonight',
    });
  });

  it('is the whole next season between two', () => {
    expect(restOfSeason(stateOf(factsOf([8, 8], 50), 8))?.fit).toMatchObject({
      covers: { kind: 'season', season: 2 },
      episodes: 8,
    });
  });

  it('is nothing while the season still airs, once all is seen, or for one short episode', () => {
    const airing = factsOf([8, 8], 60, {
      lastEpisodeToAir: {
        airDate: '2026-12-20',
        episodeNumber: 3,
        runtime: 60,
        seasonNumber: 2,
      },
      nextEpisodeToAir: {
        airDate: '2026-12-27',
        episodeNumber: 4,
        runtime: 60,
        seasonNumber: 2,
      },
      status: 'Returning Series',
    });
    expect(restOfSeason(stateOf(airing, 8))).toBeNull();
    expect(restOfSeason(stateOf(factsOf([8], 60), 8))).toBeNull();
    expect(restOfSeason(stateOf(factsOf([8], 22), 7))).toBeNull();
  });
});

describe('every fit', () => {
  const BOUNDS = {
    month: 50 * 60,
    season: 80 * 60,
    tonight: 4.25 * 60,
    weekend: 10 * 60,
  } as const;

  it('property: it can be watched in the time its wall gives, and its minutes are its episodes’', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ max: 26, min: 1 }), {
          maxLength: 12,
          minLength: 1,
        }),
        fc.integer({ max: 95, min: 11 }),
        fc.boolean(),
        (seasons, minutesAnEpisode, over) => {
          const facts = factsOf(seasons, minutesAnEpisode, {
            status: over ? 'Ended' : 'Returning Series',
          });
          for (const { fit, key } of [
            ...everyonesFits(facts, NOW),
            ...membersFits(facts, NOW),
          ]) {
            expect(fit.minutes).toBeLessThanOrEqual(BOUNDS[key]);
            expect(fit.minutes).toBe(fit.episodes * minutesAnEpisode);
            expect(fit.covers.kind === 'series').toBe(
              fit.episodes === facts.numberOfEpisodes && seasons.length > 1,
            );
          }
        },
      ),
    );
  });
});
