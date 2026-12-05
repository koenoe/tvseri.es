import type { SeriesFacts } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  airedEpisodesAt,
  episodeTotalAt,
  listedSeasonsAt,
  seasonCountAt,
  seasonsOutlookAt,
} from './airedAt';

const facts = (overrides: Partial<SeriesFacts> = {}): SeriesFacts => ({
  backdropPath: null,
  episodeRuntime: 50,
  firstAirDate: '2020-01-01',
  genreIds: [18],
  id: 1,
  imdbId: null,
  lastAirDate: '2025-01-08',
  lastEpisodeToAir: {
    airDate: '2025-01-08',
    episodeNumber: 2,
    runtime: 50,
    seasonNumber: 2,
  },
  networks: [],
  nextEpisodeToAir: {
    airDate: '2025-01-15',
    episodeNumber: 3,
    runtime: 50,
    seasonNumber: 2,
  },
  numberOfEpisodes: 18,
  originalLanguage: 'en',
  originCountries: ['GB'],
  popularity: 1,
  posterPath: null,
  seasons: [
    { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
    { airDate: '2025-01-01', episodeCount: 10, seasonNumber: 2 },
  ],
  slug: 'show',
  status: 'Returning Series',
  title: 'Show',
  totalRuntime: 900,
  type: 'Scripted',
  voteAverage: 8,
  voteCount: 100,
  ...overrides,
});

describe('airedEpisodesAt', () => {
  it('counts every earlier season and the last aired episode of the current one', () => {
    expect(airedEpisodesAt(facts(), Date.parse('2025-01-10'))).toEqual({
      bySeason: { 1: 8, 2: 2 },
      total: 10,
    });
  });

  it('adds the next episode once its air date has passed', () => {
    expect(airedEpisodesAt(facts(), Date.parse('2025-01-16'))).toEqual({
      bySeason: { 1: 8, 2: 3 },
      total: 11,
    });
  });

  it('counts the next episode from the start of its air day (UTC)', () => {
    expect(
      airedEpisodesAt(facts(), Date.parse('2025-01-15T00:00:00Z')),
    ).toEqual({ bySeason: { 1: 8, 2: 3 }, total: 11 });
    expect(
      airedEpisodesAt(facts(), Date.parse('2025-01-14T23:59:59Z')),
    ).toEqual({ bySeason: { 1: 8, 2: 2 }, total: 10 });
  });

  it('counts a fully aired show', () => {
    expect(
      airedEpisodesAt(
        facts({
          lastEpisodeToAir: {
            airDate: '2025-03-01',
            episodeNumber: 10,
            runtime: 50,
            seasonNumber: 2,
          },
          nextEpisodeToAir: null,
        }),
        Date.parse('2026-01-01'),
      ),
    ).toEqual({ bySeason: { 1: 8, 2: 10 }, total: 18 });
  });

  it('counts nothing before the first episode', () => {
    expect(
      airedEpisodesAt(
        facts({ lastEpisodeToAir: null, nextEpisodeToAir: null }),
        Date.parse('2019-01-01'),
      ),
    ).toEqual({ bySeason: { 1: 0, 2: 0 }, total: 0 });
  });

  it('never counts a season without an air date, ended or not', () => {
    expect(
      airedEpisodesAt(
        facts({
          lastEpisodeToAir: null,
          nextEpisodeToAir: null,
          seasons: [{ airDate: '', episodeCount: 8, seasonNumber: 1 }],
          status: 'Ended',
        }),
        Date.parse('2024-01-01'),
      ).total,
    ).toBe(0);
  });
});

describe('seasonsOutlookAt', () => {
  const ONE_SEASON_AIRED = facts({
    lastEpisodeToAir: {
      airDate: '2025-11-11',
      episodeNumber: 8,
      runtime: 30,
      seasonNumber: 1,
    },
    nextEpisodeToAir: null,
    seasons: [
      { airDate: '2025-09-30', episodeCount: 8, seasonNumber: 1 },
      { airDate: '2026-12-01', episodeCount: 8, seasonNumber: 2 },
    ],
  });

  it('counts the aired season and names the listed unaired one', () => {
    expect(
      seasonsOutlookAt(ONE_SEASON_AIRED, Date.parse('2026-11-18')),
    ).toEqual({ airedSeasons: 1, renewedSeason: 2 });
  });

  it('is no renewal once that season has started airing', () => {
    expect(
      seasonsOutlookAt(
        {
          ...ONE_SEASON_AIRED,
          nextEpisodeToAir: {
            airDate: '2026-12-01',
            episodeNumber: 1,
            runtime: 30,
            seasonNumber: 2,
          },
        },
        Date.parse('2026-12-02'),
      ),
    ).toEqual({ airedSeasons: 2, renewedSeason: null });
  });

  it('reads a special as the last aired episode by the seasons, not as season 0', () => {
    expect(
      seasonsOutlookAt(
        facts({
          lastEpisodeToAir: {
            airDate: '2025-12-24',
            episodeNumber: 1,
            runtime: 60,
            seasonNumber: 0,
          },
          nextEpisodeToAir: null,
          seasons: [
            { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
            { airDate: '2025-01-01', episodeCount: 10, seasonNumber: 2 },
            { airDate: '', episodeCount: 6, seasonNumber: 3 },
          ],
        }),
        Date.parse('2026-01-01'),
      ),
    ).toEqual({ airedSeasons: 2, renewedSeason: 3 });
  });
});

// Naruto Shippuden: TMDB numbers the episodes on across seasons
describe('airedEpisodesAt: episodes numbered on across seasons', () => {
  const numberedOn = facts({
    lastEpisodeToAir: {
      airDate: '2025-01-08',
      episodeNumber: 35,
      runtime: 24,
      seasonNumber: 2,
    },
    nextEpisodeToAir: {
      airDate: '2025-01-15',
      episodeNumber: 36,
      runtime: 24,
      seasonNumber: 2,
    },
    seasons: [
      { airDate: '2020-01-01', episodeCount: 32, seasonNumber: 1 },
      {
        airDate: '2025-01-01',
        episodeCount: 21,
        firstEpisodeNumber: 33,
        seasonNumber: 2,
      },
    ],
  });

  it('counts the current season from its first episode number', () => {
    expect(airedEpisodesAt(numberedOn, Date.parse('2025-01-10'))).toEqual({
      bySeason: { 1: 32, 2: 3 },
      total: 35,
    });
    // the next episode (E36) once its air date has passed
    expect(airedEpisodesAt(numberedOn, Date.parse('2025-01-16'))).toEqual({
      bySeason: { 1: 32, 2: 4 },
      total: 36,
    });
  });
});

// TMDB marks a show Canceled while its last episodes still air
describe('airedEpisodesAt: a show over while its next episode is still to air', () => {
  const cancelled = facts({
    lastEpisodeToAir: {
      airDate: '2025-03-01',
      episodeNumber: 5,
      runtime: 50,
      seasonNumber: 3,
    },
    nextEpisodeToAir: {
      airDate: '2025-03-08',
      episodeNumber: 6,
      runtime: 50,
      seasonNumber: 3,
    },
    seasons: [
      { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
      { airDate: '2022-01-01', episodeCount: 10, seasonNumber: 2 },
      { airDate: '2025-02-01', episodeCount: 8, seasonNumber: 3 },
    ],
    status: 'Canceled',
  });

  it('counts the next episode’s season up to it, not in full', () => {
    expect(airedEpisodesAt(cancelled, Date.parse('2025-03-03'))).toEqual({
      bySeason: { 1: 8, 2: 10, 3: 5 },
      total: 23,
    });
  });

  it('counts the next episode from its air day', () => {
    expect(
      airedEpisodesAt(cancelled, Date.parse('2025-03-08T00:00:00Z')),
    ).toEqual({ bySeason: { 1: 8, 2: 10, 3: 6 }, total: 24 });
  });

  it('still counts the earlier seasons in full when the last aired episode is a special', () => {
    expect(
      airedEpisodesAt(
        {
          ...cancelled,
          lastEpisodeToAir: {
            airDate: '2025-03-01',
            episodeNumber: 1,
            runtime: 50,
            seasonNumber: 0,
          },
        },
        Date.parse('2025-03-03'),
      ),
    ).toEqual({ bySeason: { 1: 8, 2: 10, 3: 5 }, total: 23 });
  });

  it('counts every started season in full once nothing is left to air', () => {
    expect(
      airedEpisodesAt(
        {
          ...cancelled,
          lastEpisodeToAir: {
            airDate: '2025-03-01',
            episodeNumber: 2,
            runtime: 50,
            seasonNumber: 1,
          },
          nextEpisodeToAir: null,
        },
        Date.parse('2025-06-01'),
      ),
    ).toEqual({ bySeason: { 1: 8, 2: 10, 3: 8 }, total: 26 });
  });
});

describe('a placeholder season in the facts (Dept. Q: S2 renewed, undated)', () => {
  const deptQ = facts({
    lastEpisodeToAir: {
      airDate: '2025-05-29',
      episodeNumber: 9,
      runtime: 50,
      seasonNumber: 1,
    },
    nextEpisodeToAir: null,
    seasons: [
      { airDate: '2025-05-29', episodeCount: 9, seasonNumber: 1 },
      { airDate: '', episodeCount: 1, seasonNumber: 2 },
    ],
    status: 'Returning Series',
  });
  const now = Date.parse('2026-12-03');

  it('is flagged, stays listed, and is no season of the count', () => {
    expect(
      listedSeasonsAt(deptQ, now).map((season) => season.placeholder),
    ).toEqual([false, true]);
    expect(seasonCountAt(deptQ, now)).toBe(1);
    expect(seasonsOutlookAt(deptQ, now)).toEqual({
      airedSeasons: 1,
      renewedSeason: 2,
    });
  });

  it('is no placeholder once TMDB dates its next episode, but no season of the count until it starts', () => {
    const dated = {
      ...deptQ,
      nextEpisodeToAir: {
        airDate: '2027-03-01',
        episodeNumber: 1,
        runtime: null,
        seasonNumber: 2,
      },
    };
    expect(
      listedSeasonsAt(dated, now).map((season) => season.placeholder),
    ).toEqual([false, false]);
    expect(seasonCountAt(dated, now)).toBe(1);
    expect(seasonCountAt(dated, Date.parse('2027-03-01'))).toBe(2);
  });
});

describe('episodeTotalAt (The Rookie: S9E01 dated, nothing of S9 aired)', () => {
  const rookie = facts({
    lastEpisodeToAir: {
      airDate: '2026-05-05',
      episodeNumber: 18,
      runtime: 43,
      seasonNumber: 8,
    },
    nextEpisodeToAir: {
      airDate: '2027-01-06',
      episodeNumber: 1,
      runtime: null,
      seasonNumber: 9,
    },
    seasons: Array.from({ length: 9 }, (_, index) => ({
      airDate: index === 8 ? '2027-01-06' : `${2018 + index}-10-16`,
      episodeCount: index === 8 ? 1 : 18,
      seasonNumber: index + 1,
    })),
  });

  it('counts the started seasons only: 144, not 145', () => {
    expect(episodeTotalAt(rookie, Date.parse('2026-12-04'))).toBe(144);
  });

  it('counts the new season from its premiere day, as the aired count does', () => {
    const premiere = Date.parse('2027-01-06');
    expect(episodeTotalAt(rookie, premiere)).toBe(145);
    expect(airedEpisodesAt(rookie, premiere).total).toBe(145);
  });
});
