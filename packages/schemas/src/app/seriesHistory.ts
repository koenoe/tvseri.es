import * as v from 'valibot';

import { RestoreWhenSchema } from '../marking';

import { AppEpisodeMarkSchema, AppRecordSourceSchema } from './parts';

/** One episode chip in the Watch History and "I'm up to…" sheets */
const AppHistoryEpisodeSchema = v.strictObject({
  airDate: v.string(),
  airDateText: v.string(),
  code: v.string(),
  dateUnknown: v.boolean(),
  episodeNumber: v.number(),
  mark: AppEpisodeMarkSchema,
  /** The record to post back (`mark-episodes`) to restore it as it was; null unless watched */
  restore: v.nullable(RestoreWhenSchema),
  /** Episode runtime in minutes, 0 when unknown */
  runtime: v.number(),
  source: v.nullable(AppRecordSourceSchema),
  title: v.string(),
  watchedAt: v.nullable(v.number()),
});

/** One regular season in the Watch History sheet */
const AppHistorySeasonSchema = v.strictObject({
  airedCount: v.number(),
  episodes: v.array(AppHistoryEpisodeSchema),
  name: v.string(),
  seasonNumber: v.number(),
  skippedCount: v.number(),
  watchedCount: v.number(),
});

/**
 * `GET /api/app/series/:id/history`: every regular season's episodes and the
 * viewer's exact watch/skip/date records, for the Watch History and "I'm up
 * to…" sheets.
 */
export const AppSeriesHistorySchema = v.strictObject({
  airedCount: v.number(),
  neverAskBefore: v.boolean(),
  seasons: v.array(AppHistorySeasonSchema),
  watchedCount: v.number(),
});

export type AppSeriesHistory = v.InferOutput<typeof AppSeriesHistorySchema>;
