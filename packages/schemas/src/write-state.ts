/**
 * What a viewer's write answers with `?include=state`: the touched series'
 * new state, read consistently after the write, so a client renders it
 * instead of working it out again
 */

import * as v from 'valibot';

import { IsoDateSchema } from './discover';
import { LibraryCountsSchema, LibraryOnSchema } from './library-page';
import { EpisodeCodeSchema } from './series-prefs';
import { SeriesViewerStateSchema } from './series-states';
import { WatchSourceSchema } from './watch-source';

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
const number = v.pipe(v.number(), v.integer());
const list = <S extends v.GenericSchema>(item: S) =>
  v.pipe(v.array(item), v.readonly());

/** `UpNextItem` (Up next / Continue watching), as a schema (`write-state.test.ts` keeps the two one shape) */
export const UpNextItemSchema = v.object({
  airDate: v.optional(IsoDateSchema),
  allOutOn: v.optional(IsoDateSchema),
  allOutSeasons: v.optional(list(number)),
  binge: v.optional(
    v.pipe(v.object({ count, date: v.nullable(IsoDateSchema) }), v.readonly()),
  ),
  code: EpisodeCodeSchema,
  episode: number,
  episodeNumbers: v.optional(list(number)),
  episodeTitle: v.optional(v.string()),
  firstEpisodeNumber: v.optional(number),
  isLatest: v.boolean(),
  lastWatchedAt: v.nullable(v.number()),
  lastWatchedCode: v.nullable(EpisodeCodeSchema),
  lastWatchedSource: v.optional(WatchSourceSchema),
  nextSeasonTba: v.boolean(),
  nextToAir: v.nullable(
    v.pipe(
      v.object({ airDate: IsoDateSchema, episode: number, season: number }),
      v.readonly(),
    ),
  ),
  posterImage: v.string(),
  runtime: v.nullable(v.number()),
  season: number,
  seasonDone: v.optional(count),
  seasonFinale: v.boolean(),
  seasonRuntimes: v.optional(list(v.number())),
  seasonTotal: count,
  seasonWatched: count,
  seriesId: number,
  slug: v.string(),
  timeLeftMinutes: v.nullable(v.number()),
  title: v.string(),
  toWatch: count,
});

export const SeriesAfterWriteSchema = v.object({
  /**
   * False when the series' facts aren't stored yet (a write never asks TMDB
   * for them): `seriesState` is then the lists' word alone (watching with no
   * next episode, finished where it may be up to date, no air date) and
   * `upNext` is null because it isn't known, not because nothing is left.
   * It matters for a started series only. `GET /me/series-states` or the
   * series page read the facts.
   */
  factsKnown: v.boolean(),
  /**
   * On the In progress list, stopped and snoozed included (`library.watching`
   * leaves a stop out)
   */
  inProgress: v.boolean(),
  library: LibraryOnSchema,
  /** The "+ Watchlist / Seen it" control's state (`GET /me/series-states`) */
  seriesState: SeriesViewerStateSchema,
  /** Stopped, and where (a new watch of a regular episode ends a stop) */
  stop: v.object({
    at: v.nullable(v.object({ at: v.number(), code: EpisodeCodeSchema })),
    stopped: v.boolean(),
  }),
  /**
   * Its Up next item; null when nothing aired is left to watch, it is set
   * aside (stopped, waiting), or its facts aren't stored yet (`factsKnown`)
   */
  upNext: v.nullable(UpNextItemSchema),
});

export type SeriesAfterWrite = v.InferOutput<typeof SeriesAfterWriteSchema>;

export const WriteStateSchema = v.object({
  counts: LibraryCountsSchema,
  /** Every series the write touched, by its id as a string */
  series: v.record(v.string(), SeriesAfterWriteSchema),
});

export type WriteState = v.InferOutput<typeof WriteStateSchema>;

/**
 * A write's answer with `?include=state`: its usual fields (a mark's written
 * `items`, else `message`) and `state`
 */
export const WriteAnswerSchema = v.object({ state: WriteStateSchema });

export type WriteAnswer = v.InferOutput<typeof WriteAnswerSchema>;
