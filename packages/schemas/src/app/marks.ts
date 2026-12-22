import * as v from 'valibot';

import { MAX_SEASON_NUMBER } from '../episode-code';
import { LibraryCountsSchema } from '../library-page';
import {
  EpisodeRefSchema,
  MAX_EPISODES_PER_MARK_ACTION,
  MarkWhenSchema,
  RestoreWhenSchema,
} from '../marking';
import { UpdateSeriesPrefsSchema } from '../series-prefs';
import { WatchedAtSchema } from '../watched';
import { SeriesAfterWriteSchema } from '../write-state';
import { AppUpNextFactSchema } from './profileParts';
import { AppSeasonSchema } from './season';
import { AppSeriesMeSchema } from './seriesMe';

const seasonNumber = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.maxValue(MAX_SEASON_NUMBER),
);

const episodeList = <T extends v.GenericSchema>(item: T) =>
  v.pipe(
    v.array(item),
    v.minLength(1),
    v.maxLength(MAX_EPISODES_PER_MARK_ACTION),
  );

/** The picker answers a press can carry (`WhenChoice`'s kinds on the web) */
const MarkViaWhenSchema = v.picklist([
  'now',
  'yesterday',
  'weekend',
  'release',
  'unknown',
  'day',
]);

export type MarkViaWhen = v.InferOutput<typeof MarkViaWhenSchema>;

/**
 * The button the command came from. A command alone can't tell Seen it from
 * a whole-series mark, or Last weekend from a picked day, and the web words
 * those toasts from the press; with `via` the route words them the same.
 * It never changes what is written or the Undo.
 * - `markUpTo`: I'm up to… `upTo`, on its mark command (the unmark of the
 *   later episodes is a second command); `omitWhen` from a press that
 *   offers no date (the welcome's answers, every mark undated): the toast
 *   leaves the date words out, as the web's `omitWhen`;
 * - `markEpisodes`: a picker answer; `seasonNumber` or `wholeSeries` when
 *   it named a scope (Use release dates after a season mark, a season
 *   dated in the history editor). `day` keeps the command's date words.
 */
export const MarkViaSchema = v.variant('press', [
  v.strictObject({ press: v.literal('markSeen') }),
  v.strictObject({ press: v.literal('markNext') }),
  v.strictObject({ press: v.literal('beforeToo') }),
  v.strictObject({
    omitWhen: v.optional(v.literal(true)),
    press: v.literal('markUpTo'),
    upTo: v.strictObject(EpisodeRefSchema.entries),
    when: MarkViaWhenSchema,
  }),
  v.strictObject({
    press: v.literal('markEpisodes'),
    seasonNumber: v.optional(seasonNumber),
    when: MarkViaWhenSchema,
    wholeSeries: v.optional(v.literal(true)),
  }),
]);

export type MarkVia = v.InferOutput<typeof MarkViaSchema>;

const via = { via: v.optional(MarkViaSchema) };

/**
 * `POST /api/app/series/:id/marks`: one command for any marking, list, or
 * preference mutation on a series, validated before passing straight to the
 * shared marking write core (`writeMarks`).
 */
export const AppSeriesMarkInputSchema = v.variant('kind', [
  v.strictObject({
    episodes: episodeList(
      v.strictObject({
        ...EpisodeRefSchema.entries,
        when: v.variant('kind', [MarkWhenSchema, RestoreWhenSchema]),
      }),
    ),
    kind: v.literal('mark-episodes'),
    ...via,
  }),
  v.strictObject({
    episodes: episodeList(EpisodeRefSchema),
    kind: v.literal('unmark-episodes'),
    ...via,
  }),
  v.strictObject({
    kind: v.literal('mark-scope'),
    seasonNumber: v.optional(seasonNumber),
    when: v.variant('kind', [
      v.strictObject({ kind: v.literal('now') }),
      v.strictObject({ kind: v.literal('date'), watchedAt: WatchedAtSchema }),
      v.strictObject({ kind: v.literal('unknown') }),
    ]),
    ...via,
  }),
  v.strictObject({
    kind: v.literal('unmark-scope'),
    seasonNumber: v.optional(seasonNumber),
    ...via,
  }),
  v.strictObject({ kind: v.literal('mark-next'), ...via }),
  /** `StopAtInputSchema`: marks up to `upTo`, unmarks the later episodes, then stops */
  v.strictObject({
    kind: v.literal('stop-at'),
    upTo: v.strictObject(EpisodeRefSchema.entries),
    ...via,
  }),
  v.strictObject({
    kind: v.literal('set-in-list'),
    list: v.picklist(['favorites', 'watchlist']),
    value: v.boolean(),
    ...via,
  }),
  v.strictObject({
    kind: v.literal('prefs'),
    patch: UpdateSeriesPrefsSchema,
    ...via,
  }),
]);

export type AppSeriesMarkInput = v.InferOutput<typeof AppSeriesMarkInputSchema>;

/**
 * What `POST /api/app/series/:id/marks` answers: everything the write
 * changed, so the app applies it to the series it shows without reloading
 * its series, its seasons, Home or the profile's lanes
 */
export const AppSeriesMarkResultSchema = v.strictObject({
  /**
   * Where the series sits now (its shelves, Up next, the library counts),
   * as the API reads it after the write (`WriteState`); null when the API
   * didn't answer it
   */
  placement: v.nullable(
    v.strictObject({
      counts: LibraryCountsSchema,
      /** The card's `lastWatchedService` for that Up next; null when it has none */
      lastWatchedService: v.nullable(v.string()),
      series: SeriesAfterWriteSchema,
      /**
       * The Continue watching card's facts line for the series' Up next
       * after the write, as `/home/me` words it; null when it has none
       */
      upNextFacts: v.nullable(v.array(AppUpNextFactSchema)),
    }),
  ),
  /**
   * The seasons whose wall changed (a mark, a skip, Next up moving in or
   * out, a wait), with the viewer's marks, in order. A season whose
   * episodes didn't load is left out: the app reads it again itself
   */
  seasons: v.array(AppSeasonSchema),
  /** The viewer's parts of the series page after the write */
  series: AppSeriesMeSchema,
  /** The toast's words; null for a write the web shows none for (an Undo) */
  toast: v.nullable(v.strictObject({ title: v.string() })),
  /**
   * The commands that put back exactly what this write changed, to post to
   * the same route in order; null when there is nothing to undo
   */
  undo: v.nullable(v.array(AppSeriesMarkInputSchema)),
});

export type AppSeriesMarkResult = v.InferOutput<
  typeof AppSeriesMarkResultSchema
>;
