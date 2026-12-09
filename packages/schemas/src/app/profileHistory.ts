import * as v from 'valibot';

import { WatchSourceSchema } from '../watch-source';
import { AppRecordSourceSchema } from './parts';

const AppHistoryEpisodeSchema = v.strictObject({
  code: v.string(),
  episode: v.number(),
  key: v.string(),
  /** The minutes `runtimeText` words, 0 when unknown */
  runtimeMinutes: v.number(),
  runtimeText: v.string(),
  season: v.number(),
  source: v.nullable(AppRecordSourceSchema),
  title: v.nullable(v.string()),
});

const AppHistoryRowSchema = v.strictObject({
  backdropColor: v.string(),
  bulk: v.boolean(),
  countText: v.nullable(v.string()),
  episodes: v.array(AppHistoryEpisodeSchema),
  episodeTitle: v.nullable(v.string()),
  isNewToYou: v.boolean(),
  key: v.string(),
  onWatchlist: v.boolean(),
  poster: v.string(),
  range: v.string(),
  /** The row's minutes, its episodes' added up; 0 when unknown */
  runtimeMinutes: v.number(),
  runtimeText: v.string(),
  season: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  source: v.nullable(AppRecordSourceSchema),
  title: v.string(),
});

const AppHistoryDaySchema = v.strictObject({
  day: v.number(),
  key: v.string(),
  rows: v.array(AppHistoryRowSchema),
  weekday: v.string(),
});

const AppHistoryMonthSchema = v.strictObject({
  days: v.array(AppHistoryDaySchema),
  key: v.string(),
  summary: v.string(),
  title: v.string(),
});

const AppHistorySourceRowSchema = v.strictObject({
  count: v.number(),
  id: WatchSourceSchema,
  label: v.string(),
  logo: v.nullable(v.string()),
  name: v.string(),
});

const AppHistoryJumpMonthSchema = v.strictObject({
  count: v.number(),
  key: v.string(),
  label: v.string(),
  runtimeText: v.string(),
  shortLabel: v.string(),
});

const AppHistoryJumpYearSchema = v.strictObject({
  count: v.number(),
  months: v.array(AppHistoryJumpMonthSchema),
  year: v.number(),
});

/** `GET /api/app/u/[username]/history` */
export const AppProfileHistorySchema = v.strictObject({
  cameFrom: v.nullable(
    v.strictObject({
      active: v.nullable(WatchSourceSchema),
      activeCount: v.nullable(v.number()),
      activeLabel: v.nullable(v.string()),
      sources: v.array(AppHistorySourceRowSchema),
      totalCount: v.number(),
      unknownLine: v.nullable(v.string()),
    }),
  ),
  episodesCount: v.number(),
  filterZero: v.nullable(
    v.strictObject({
      body: v.string(),
      nextMonthKey: v.nullable(v.string()),
      nextMonthTitle: v.nullable(v.string()),
      title: v.string(),
    }),
  ),
  isOwner: v.boolean(),
  jump: v.strictObject({
    thisWeek: v.nullable(
      v.strictObject({
        count: v.number(),
        latestLabel: v.nullable(v.string()),
      }),
    ),
    years: v.array(AppHistoryJumpYearSchema),
  }),
  months: v.array(AppHistoryMonthSchema),
  newerMonth: v.nullable(
    v.strictObject({
      key: v.string(),
      title: v.string(),
    }),
  ),
  nextCursor: v.nullable(v.string()),
  timeZone: v.string(),
  undatedCount: v.number(),
  undatedLine: v.nullable(v.string()),
  username: v.string(),
});

export type AppProfileHistory = v.InferOutput<typeof AppProfileHistorySchema>;
