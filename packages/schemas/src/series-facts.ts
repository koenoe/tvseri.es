import * as v from 'valibot';

import { readonlyArray, readonlyObject } from './readonly';
import { EpisodeSchema } from './tv-series';

/** An episode as the series facts keep it */
const SeriesFactsEpisodeSchema = readonlyObject({
  /** YYYY-MM-DD */
  airDate: v.string(),
  episodeNumber: v.number(),
  /**
   * TMDB's mark, when it has one: the season's (or show's) finale, or the
   * last before a mid-season break. Absent from facts cached before it was
   * read (they refresh within a day)
   */
  episodeType: EpisodeSchema.entries.episodeType,
  runtime: v.nullable(v.number()),
  seasonNumber: v.number(),
});

export type SeriesFactsEpisode = v.InferOutput<typeof SeriesFactsEpisodeSchema>;

/**
 * The facts about a show that the profile overview, premieres, Coming up,
 * the season ledger and the duration rows need, from one TMDB details call,
 * shared by every user (Cache table, 24 h). Aired counts are derived at read
 * time from `lastEpisodeToAir` / `nextEpisodeToAir` (`airedEpisodesAt`), so
 * they don't go stale while cached. Specials (season 0) are left out.
 */
export const SeriesFactsSchema = readonlyObject({
  backdropPath: v.nullable(v.string()),
  /** Typical episode length in minutes, null when unknown */
  episodeRuntime: v.nullable(v.number()),
  /** YYYY-MM-DD, '' when unknown */
  firstAirDate: v.string(),
  genreIds: readonlyArray(v.number()),
  id: v.number(),
  imdbId: v.nullable(v.string()),
  lastAirDate: v.string(),
  lastEpisodeToAir: v.nullable(SeriesFactsEpisodeSchema),
  networks: readonlyArray(readonlyObject({ id: v.number(), name: v.string() })),
  nextEpisodeToAir: v.nullable(SeriesFactsEpisodeSchema),
  /** All regular episodes, aired or not; a placeholder season's aside (`isPlaceholderSeason`) */
  numberOfEpisodes: v.number(),
  originalLanguage: v.string(),
  originCountries: readonlyArray(v.string()),
  popularity: v.number(),
  posterPath: v.nullable(v.string()),
  /** Regular seasons only. `firstEpisodeNumber` absent means 1 (TvSeries.seasons) */
  seasons: readonlyArray(
    readonlyObject({
      airDate: v.string(),
      episodeCount: v.number(),
      firstEpisodeNumber: v.optional(v.number()),
      seasonNumber: v.number(),
    }),
  ),
  slug: v.string(),
  /** TMDB status: Returning Series, Ended, Canceled, In Production, Planned... */
  status: v.string(),
  title: v.string(),
  /** Estimate: episodeRuntime × numberOfEpisodes, null when unknown */
  totalRuntime: v.nullable(v.number()),
  /** TMDB type: Scripted, Miniseries, Documentary, Reality... */
  type: v.nullable(v.string()),
  voteAverage: v.number(),
  voteCount: v.number(),
});

export type SeriesFacts = v.InferOutput<typeof SeriesFactsSchema>;
