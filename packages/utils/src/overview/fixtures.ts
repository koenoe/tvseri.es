import type { SeriesFacts } from '@tvseri.es/schemas';

import { analyzeShow, type ShowInput } from './showState';

/** The overview blocks' tests share these: one show, its facts and watches */
export const NOW = Date.parse('2026-11-12T12:00:00Z');
export const DAY = 86_400_000;
export const day = (offset: number) =>
  new Date(NOW + offset * 86_400_000).toISOString().slice(0, 10);

export const ep = (season: number, episode: number, airDate: string) => ({
  airDate,
  episodeNumber: episode,
  runtime: 50,
  seasonNumber: season,
});

export const facts = (overrides: Partial<SeriesFacts> = {}): SeriesFacts => ({
  backdropPath: null,
  episodeRuntime: 50,
  firstAirDate: '2020-01-01',
  genreIds: [],
  id: 1,
  imdbId: null,
  lastAirDate: day(-1),
  // TMDB marks it the finale: the sign the season is all out
  lastEpisodeToAir: { ...ep(2, 8, day(-1)), episodeType: 'finale' },
  networks: [],
  nextEpisodeToAir: null,
  numberOfEpisodes: 16,
  originalLanguage: 'en',
  originCountries: [],
  popularity: 1,
  posterPath: '/p.jpg',
  seasons: [
    { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
    { airDate: '2021-01-01', episodeCount: 8, seasonNumber: 2 },
  ],
  slug: 'show',
  status: 'Returning Series',
  title: 'Show',
  totalRuntime: 800,
  type: null,
  voteAverage: 0,
  voteCount: 0,
  ...overrides,
});

export const watched = (
  list: ReadonlyArray<readonly [number, number]>,
  watchedAt = NOW - 86_400_000,
) =>
  list.map(([seasonNumber, episodeNumber]) => ({
    episodeNumber,
    seasonNumber,
    watchedAt,
  }));

export const range = (season: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => [season, from + i] as const);

export const state = (
  overrides: Partial<ShowInput> & { facts?: SeriesFacts } = {},
) =>
  analyzeShow(
    {
      facts: facts(),
      prefs: { paused: null, pausedAt: null, skipped: [] },
      watched: watched([...range(1, 1, 8), ...range(2, 1, 5)]),
      ...overrides,
    },
    NOW,
  );
