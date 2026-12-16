import * as v from 'valibot';

import { ConnectionServiceSchema } from './connection-service';
import { NotThisShowSchema } from './connections';
import { MAX_SEASON_NUMBER } from './episode-code';
import { PositiveIdSchema } from './positive-id';
import { ImportIdSchema, WatchSourceSchema } from './watch-source';
import {
  DateUnknownSchema,
  MAX_EPISODE_RUNTIME,
  SyncTagSchema,
  WatchedAtSchema,
} from './watched';

/**
 * Inputs of the web's marking server actions (`apps/web/src/lib/marking`),
 * validated before each calls the API.
 */

const count = (max: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(max));

/** Most episodes one action takes (a long daily show's season fits). */
export const MAX_EPISODES_PER_MARK_ACTION = 2000;

export const EpisodeRefSchema = v.object({
  episodeNumber: count(9999),
  seasonNumber: count(MAX_SEASON_NUMBER),
});

export type EpisodeRef = Readonly<v.InferOutput<typeof EpisodeRefSchema>>;

/**
 * When an episode was watched:
 * - `now`: Just now (the default everywhere)
 * - `date`: a picked moment (epoch ms)
 * - `unknown`: I don't remember (`dateUnknown`)
 * - `release`: local noon of the episode's air date; `tzOffsetMinutes` is the
 *   browser's `Date#getTimezoneOffset()` (UTC minus local, in minutes)
 */
export const MarkWhenSchema = v.variant('kind', [
  v.object({ kind: v.literal('now') }),
  v.object({ kind: v.literal('date'), watchedAt: WatchedAtSchema }),
  v.object({ kind: v.literal('unknown') }),
  v.object({
    kind: v.literal('release'),
    tzOffsetMinutes: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(-840),
      v.maxValue(840),
    ),
  }),
]);

export type MarkWhen = v.InferOutput<typeof MarkWhenSchema>;

const episodeList = <T extends v.GenericSchema>(item: T) =>
  v.pipe(
    v.array(item),
    v.minLength(1),
    v.maxLength(MAX_EPISODES_PER_MARK_ACTION),
  );

/**
 * Undo of an unmark: the record exactly as it was. The server keeps `provider`
 * only when it's a service it knows; `source` (a sync, Plex, an import, here)
 * lets a restored mark keep its tag.
 */
export const RestoreWhenSchema = v.object({
  dateUnknown: v.optional(DateUnknownSchema),
  /** An import's id, or a sync's tag: the restored mark rejoins it */
  importId: v.optional(v.union([ImportIdSchema, SyncTagSchema])),
  kind: v.literal('restore'),
  provider: v.optional(v.pipe(v.string(), v.maxLength(100))),
  /** The record's minutes: an episode TMDB no longer lists is put back with them */
  runtime: v.optional(
    v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.maxValue(MAX_EPISODE_RUNTIME),
    ),
  ),
  source: v.optional(WatchSourceSchema),
  watchedAt: WatchedAtSchema,
});

export type RestoreWhen = v.InferOutput<typeof RestoreWhenSchema>;

/** Mark (or re-date) episodes, each with its own date, or restore them. */
export const MarkEpisodesInputSchema = v.object({
  episodes: episodeList(
    v.object({
      ...EpisodeRefSchema.entries,
      when: v.variant('kind', [MarkWhenSchema, RestoreWhenSchema]),
    }),
  ),
  seriesId: PositiveIdSchema,
});

export const UnmarkEpisodesInputSchema = v.object({
  episodes: episodeList(EpisodeRefSchema),
  seriesId: PositiveIdSchema,
});

/** Mark every not-yet-watched aired episode of a season (or of the show). */
export const MarkScopeInputSchema = v.object({
  seasonNumber: v.optional(count(MAX_SEASON_NUMBER)),
  seriesId: PositiveIdSchema,
  when: v.variant('kind', [
    v.object({ kind: v.literal('now') }),
    v.object({ kind: v.literal('date'), watchedAt: WatchedAtSchema }),
    v.object({ kind: v.literal('unknown') }),
  ]),
});

export const UnmarkScopeInputSchema = v.object({
  seasonNumber: v.optional(count(MAX_SEASON_NUMBER)),
  seriesId: PositiveIdSchema,
});

/**
 * A partial watch told as history (the welcome's Stopped after…): every
 * aired regular episode up to `upTo` marked, undated, every later one
 * unmarked, then the series stopped there, in that order in one write
 */
export const StopAtInputSchema = v.object({
  seriesId: PositiveIdSchema,
  upTo: v.strictObject(EpisodeRefSchema.entries),
});

export const SetInListInputSchema = v.object({
  list: v.picklist(['favorites', 'watchlist']),
  seriesId: PositiveIdSchema,
  value: v.boolean(),
});

export const SeriesIdInputSchema = v.object({ seriesId: PositiveIdSchema });

/** The Library's bulk actions: lists and prefs, never watched */
export const BULK_LIBRARY_OPS = [
  'favourites-add',
  'favourites-remove',
  /** Stopped (Stop all, Select): the `paused: 'stop'` pref */
  'stop',
  /** Undo of a stop: the pref as before (no answer, so Paused asks again) */
  'unstop',
  /** Watching again: Keep, so Paused asks only after new watching */
  'resume',
  'watchlist-add',
  'watchlist-remove',
] as const;

export type BulkLibraryOp = (typeof BULK_LIBRARY_OPS)[number];

export const BULK_LIBRARY_MAX = 50;

/**
 * One bulk command's shows: one to `BULK_LIBRARY_MAX`, so a request's
 * fan-out stays bounded (the web's and the app's command alike)
 */
export const bulkLibraryList = <
  const Item extends v.GenericSchema<unknown, unknown>,
>(
  item: Item,
) => v.pipe(v.array(item), v.minLength(1), v.maxLength(BULK_LIBRARY_MAX));

/** When a show went on a list (ms): a re-add (Undo) puts it back there */
export const BulkAddedAtSchema = v.pipe(v.number(), v.integer(), v.minValue(0));

export const BulkLibraryInputSchema = v.object({
  /** Each show, with its original added date for a re-add (Undo) */
  items: bulkLibraryList(
    v.object({
      addedAt: v.optional(BulkAddedAtSchema),
      id: PositiveIdSchema,
    }),
  ),
  op: v.picklist(BULK_LIBRARY_OPS),
});

export type BulkLibraryInput = v.InferInput<typeof BulkLibraryInputSchema>;

export type BulkLibraryResult = Readonly<{
  done: ReadonlyArray<number>;
  failed: ReadonlyArray<number>;
}>;

/**
 * Not this show (the unmark toast of what a sync wrote): the service whose
 * titles that matched the show are not it
 */
export const NotThisShowInputSchema = v.object({
  seriesId: PositiveIdSchema,
  service: ConnectionServiceSchema,
});

/** Forget one remembered title (the confirmation's Undo, Connected apps) */
export const ForgetNotThisShowInputSchema = v.object({
  ...NotThisShowInputSchema.entries,
  title: NotThisShowSchema.entries.title,
});
