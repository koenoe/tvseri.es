import * as v from 'valibot';

import { MAX_SEASON_NUMBER } from './episode-code';
import { PositiveIdSchema } from './positive-id';
import { readonlyArray, readonlyObject } from './readonly';
import { WatchProviderBodySchema } from './watch-provider';
import { ImportIdSchema, isSyncTag, WatchSourceSchema } from './watch-source';

/** ISO 3166-1 alpha-2, e.g. `GB` */
const RegionSchema = v.pipe(v.string(), v.regex(/^[A-Z]{2}$/));

const boundedString = (max: number) => v.pipe(v.string(), v.maxLength(max));
const count = (max: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(max));

/**
 * The fields older clients send along that the API ignores: what a show or
 * episode is called and its images are TMDB's, looked up by id and number
 * (lists and History are read on public profiles, so a client never names
 * what they show). Bounded as before, so an old client's body parses as it
 * did.
 */
const ignored = (max: number) => v.optional(v.nullable(boundedString(max)));

/** The show a watched operation names: its id; the rest is ignored */
export const TvSeriesForWatchedSchema = v.object({
  id: PositiveIdSchema,
  posterPath: ignored(200),
  slug: ignored(500),
  title: ignored(1000),
});

/** An episode's longest runtime a watched record takes, in minutes */
export const MAX_EPISODE_RUNTIME = 1440;

/**
 * The episode a watched operation names, by season and number. `runtime` is
 * kept only for an episode TMDB no longer lists (Undo puts its record back);
 * the rest is ignored.
 */
export const EpisodeForWatchedSchema = v.object({
  airDate: ignored(40),
  episodeNumber: count(9999),
  // Minutes; the longest TV specials run a few hours
  runtime: count(MAX_EPISODE_RUNTIME),
  seasonNumber: count(MAX_SEASON_NUMBER),
  stillPath: ignored(200),
  title: ignored(1000),
});

export type EpisodeForWatched = v.InferOutput<typeof EpisodeForWatchedSchema>;

export const MIN_WATCHED_AT = Date.UTC(2000, 0, 1);
/** Some slack for clock skew between the client and the API */
const MAX_WATCHED_AT_AHEAD_MS = 24 * 60 * 60 * 1000;

/**
 * Epoch ms, from 2000-01-01 to a day from now: a future date would land in the
 * stats of a year that hasn't happened.
 */
export const WatchedAtSchema = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(MIN_WATCHED_AT, 'watchedAt is before 2000'),
  v.check(
    (value) => value <= Date.now() + MAX_WATCHED_AT_AHEAD_MS,
    'watchedAt is in the future',
  ),
);

/**
 * "I don't remember": the episode is watched, the date isn't known. Only ever
 * `true` (absent otherwise). `watchedAt` then holds when it was marked.
 */
export const DateUnknownSchema = v.literal(true);

export const WatchedItemSchema = v.object({
  dateUnknown: v.optional(DateUnknownSchema),
  episodeAirDate: v.optional(v.string()),
  episodeNumber: v.number(),
  episodeStillImage: v.optional(v.nullable(v.string())),
  episodeStillPath: v.optional(v.nullable(v.string())),
  episodeTitle: v.optional(v.string()),
  /** Written by an import; Undo deletes only items that still carry it */
  importId: v.optional(v.string()),
  /** Built from `posterPath` on every read; never stored */
  posterImage: v.optional(v.string()),
  posterPath: v.string(),
  runtime: v.fallback(v.number(), 0),
  seasonNumber: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  /**
   * Stored on every write; read it through `watchSourceOf`, which knows older
   * records too.
   */
  source: v.optional(WatchSourceSchema),
  title: v.string(),
  userId: v.string(),
  watchedAt: v.number(),
  /**
   * TMDB's id of the provider, stored since the "Apple TV" rename made a
   * store and a service share a name (Stats' "Bought, not streamed")
   */
  watchProviderId: v.optional(v.nullable(v.number())),
  watchProviderLogoImage: v.optional(v.nullable(v.string())),
  watchProviderLogoPath: v.optional(v.nullable(v.string())),
  watchProviderName: v.optional(v.nullable(v.string())),
});

export type WatchedItem = Readonly<v.InferOutput<typeof WatchedItemSchema>>;

/**
 * `GET /user/:id/watched`: a page of History, newest first (`sort_direction`
 * turns it). Every item has `source` where it is known (`watchSourceOf`);
 * only the owner's carry `importId`.
 *
 * With `?from=<WatchSource>` only that source's watches: a page holds up to
 * `limit` of them, read from at most 2,000 items, so a short or even empty
 * page with a `nextCursor` is normal (read on). An empty first page (no
 * cursor) of a filtered range (`start_date` and `end_date`) also says where
 * the source's nearest newer watch outside it is, for a month it never
 * touched (HS States 5); the diary reads on to the older ones itself.
 */
export const HistoryPageSchema = readonlyObject({
  items: readonlyArray(v.pipe(WatchedItemSchema, v.readonly())),
  /** `watchedAt` of the oldest watch from the source after `end_date`; null: none */
  newer: v.optional(v.nullable(v.number())),
  nextCursor: v.nullable(v.string()),
});

export type HistoryPage = v.InferOutput<typeof HistoryPageSchema>;

/**
 * Body of the mark-watched routes (season, show). Without
 * `watchedAt` or `dateUnknown` the mark is "Just now".
 */
export const CreateWatchedItemSchema = v.intersect([
  v.pipe(
    v.object({
      dateUnknown: v.optional(DateUnknownSchema),
      region: v.optional(RegionSchema),
      watchedAt: v.optional(WatchedAtSchema),
      watchProvider: v.optional(v.nullable(WatchProviderBodySchema)),
    }),
    v.check(
      (input) => !(input.dateUnknown && input.watchedAt !== undefined),
      'Use watchedAt or dateUnknown, not both',
    ),
  ),
  v.union([
    v.object({
      watchProvider: WatchProviderBodySchema,
    }),
    v.object({
      watchProvider: v.null(),
    }),
    v.object({
      region: RegionSchema,
    }),
  ]),
]);

/**
 * One watched episode as a batch sends it (the watched batch and imports,
 * where the web's matcher resolved the title to a show)
 */
export const WatchedEpisodeEntrySchema = v.object({
  dateUnknown: v.optional(DateUnknownSchema),
  episode: EpisodeForWatchedSchema,
  tvSeries: TvSeriesForWatchedSchema,
  // With dateUnknown, the time it was marked
  watchedAt: WatchedAtSchema,
  watchProvider: v.optional(v.nullable(WatchProviderBodySchema)),
});

/** A sync's tag in place of an import id (`<service>-sync:<uuid>`) */
export const SyncTagSchema = v.pipe(v.string(), v.check(isSyncTag));

/** Most episodes one watched batch request takes (mark and unmark) */
export const WATCHED_BATCH_MAX = 50;

export const CreateWatchedItemBatchSchema = v.pipe(
  v.array(
    v.object({
      ...WatchedEpisodeEntrySchema.entries,
      // Undo of an unmark puts an imported or synced episode back with its
      // tag; the API keeps an import's only for the caller's open last import
      importId: v.optional(v.union([ImportIdSchema, SyncTagSchema])),
      /**
       * Undo of an unmark: the source the record had, as the reads gave it
       * (none for an older record nothing names). Ignored on any other mark
       */
      source: v.optional(WatchSourceSchema),
      userId: boundedString(64),
    }),
  ),
  v.minLength(1, 'Batch cannot be empty.'),
  v.maxLength(
    WATCHED_BATCH_MAX,
    `Batch size too large. Maximum ${WATCHED_BATCH_MAX} items per request.`,
  ),
);

export const DeleteWatchedItemBatchSchema = v.pipe(
  v.array(
    v.object({
      episodeNumber: count(9999),
      seasonNumber: count(MAX_SEASON_NUMBER),
      tvSeries: TvSeriesForWatchedSchema,
      userId: boundedString(64),
    }),
  ),
  v.minLength(1, 'Batch cannot be empty.'),
  v.maxLength(
    WATCHED_BATCH_MAX,
    `Batch size too large. Maximum ${WATCHED_BATCH_MAX} items per request.`,
  ),
);

export type CreateWatchedItem = v.InferOutput<typeof CreateWatchedItemSchema>;
export type CreateWatchedItemBatch = v.InferOutput<
  typeof CreateWatchedItemBatchSchema
>;
export type DeleteWatchedItemBatch = v.InferOutput<
  typeof DeleteWatchedItemBatchSchema
>;

/** One watched episode in `GET /me/export/everything.json` */
export type ExportedWatchedItem = Readonly<{
  /** ISO timestamp; null for "I don't remember" */
  watchedAt: string | null;
  /** When it was marked (epoch ms), also set for an undated one */
  markedAt: number;
  episodeNumber: number;
  episodeTitle: string | null;
  runtime: number;
  seasonNumber: number;
  seriesId: number;
  title: string;
  watchProvider: string | null;
}>;
