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
  }),
  v.strictObject({
    episodes: episodeList(EpisodeRefSchema),
    kind: v.literal('unmark-episodes'),
  }),
  v.strictObject({
    kind: v.literal('mark-scope'),
    seasonNumber: v.optional(seasonNumber),
    when: v.variant('kind', [
      v.strictObject({ kind: v.literal('now') }),
      v.strictObject({ kind: v.literal('date'), watchedAt: WatchedAtSchema }),
      v.strictObject({ kind: v.literal('unknown') }),
    ]),
  }),
  v.strictObject({
    kind: v.literal('unmark-scope'),
    seasonNumber: v.optional(seasonNumber),
  }),
  v.strictObject({
    kind: v.literal('mark-next'),
  }),
  v.strictObject({
    kind: v.literal('set-in-list'),
    list: v.picklist(['favorites', 'watchlist']),
    value: v.boolean(),
  }),
  v.strictObject({
    kind: v.literal('prefs'),
    patch: UpdateSeriesPrefsSchema,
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
      series: SeriesAfterWriteSchema,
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
