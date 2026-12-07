import * as v from 'valibot';

import { MAX_SEASON_NUMBER } from '../episode-code';
import {
  EpisodeRefSchema,
  MAX_EPISODES_PER_MARK_ACTION,
  MarkWhenSchema,
  RestoreWhenSchema,
} from '../marking';
import { UpdateSeriesPrefsSchema } from '../series-prefs';
import { WatchedAtSchema } from '../watched';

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
