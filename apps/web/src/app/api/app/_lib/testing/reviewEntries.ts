import type {
  ConnectionUnresolved,
  Season,
  TvSeries,
} from '@tvseri.es/schemas';

/**
 * The review list's entries for the routes' tests: one of each question,
 * as the API lists them
 */

export const TOP_BOY = {
  id: 7,
  numberOfSeasons: 1,
  posterImage: '',
  posterPath: '/p.jpg',
  releaseYear: '2019',
  seasons: [{ seasonNumber: 1 }],
  slug: 'top-boy',
  title: 'Top Boy',
} as unknown as TvSeries;

export const SEASON_1 = {
  episodes: [
    { airDate: '2019-09-13', episodeNumber: 1, runtime: 50, title: 'One' },
    { airDate: '2019-09-13', episodeNumber: 2, runtime: 50, title: 'Two' },
  ],
} as unknown as Season;

const WATCHED_AT = Date.UTC(2026, 9, 2, 20);

const row = (title: string, season: string, episode: string) => ({
  episode,
  season,
  title,
});

export const ambiguous = (
  key: string,
  episode: string,
): ConnectionUnresolved => ({
  candidates: [
    {
      id: 7,
      network: 'Netflix',
      posterImage: null,
      title: 'Top Boy',
      year: '2019',
    },
    {
      id: 8,
      network: 'Channel 4',
      posterImage: null,
      title: 'Top Boy',
      year: '2011',
    },
  ],
  key,
  kind: 'ambiguous',
  row: row('Top Boy', 'Season 1', episode),
  watchedAt: WATCHED_AT,
});

export const seriesNotFound = (
  key: string,
  episode: string,
): ConnectionUnresolved => ({
  key,
  kind: 'series-not-found',
  row: row('Kingdom of Dreams', 'Season 1', episode),
  watchedAt: WATCHED_AT,
});

export const episodeNotFound = (key: string): ConnectionUnresolved => ({
  episodes: [{ episodeNumber: 1, seasonNumber: 2, title: 'Pilot' }],
  key,
  kind: 'episode-not-found',
  row: row('Wednesday', 'Season 2', 'Part 1 Recap'),
  series: {
    id: 119051,
    network: null,
    posterImage: null,
    title: 'Wednesday',
    year: '2022',
  },
  watchedAt: WATCHED_AT,
});

const looksWatched = (key: string): ConnectionUnresolved => ({
  after: { episodeNumber: 3, seasonNumber: 2 },
  episode: { episodeNumber: 2, seasonNumber: 2, title: 'Goodbye, Mrs. Selvig' },
  key,
  kind: 'looks-watched',
  row: row('Severance', 'Season 2', 'Goodbye, Mrs. Selvig'),
  series: {
    id: 95396,
    network: null,
    posterImage: null,
    title: 'Severance',
    year: '2022',
  },
  watchedAt: WATCHED_AT,
});

export const REVIEW_PAGE: ReadonlyArray<ConnectionUnresolved> = [
  ambiguous('8101', 'Episode 1'),
  seriesNotFound('8102', 'Chapter 1'),
  ambiguous('8103', 'Episode 2'),
  episodeNotFound('8104'),
  looksWatched('8105'),
  seriesNotFound('8106', 'Chapter 2'),
];
