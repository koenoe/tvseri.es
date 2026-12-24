import * as v from 'valibot';

import { AppProfileIdentitySchema } from './profileParts';

const AppStatsYearSummarySchema = v.strictObject({
  episodeCount: v.number(),
  weeklyCounts: v.array(v.number()),
  year: v.number(),
});

const AppStatsTileSchema = v.strictObject({
  deltaText: v.nullable(v.string()),
  deltaTone: v.picklist(['cyan', 'neutral', 'pink']),
  id: v.picklist([
    'average',
    'episodes',
    'favourites',
    'runtime',
    'series',
    'streak',
  ]),
  label: v.string(),
  subtext: v.nullable(v.string()),
  value: v.string(),
});

const AppStatsShowRowSchema = v.strictObject({
  activeWeeks: v.array(v.number()),
  backdropColor: v.string(),
  firstWeek: v.number(),
  lastWeek: v.number(),
  /** "Jan – Feb", "Apr": where the row's line sits, for a window that misses it */
  months: v.string(),
  orderIndex: v.number(),
  /**
   * 0 = most hours (ties in the order watched): sorted by hours the list
   * goes by it, and only the top 20 show (16 on a phone) until expanded
   */
  rank: v.number(),
  runtimeText: v.string(),
  seriesId: v.number(),
  status: v.picklist(['finished', 'paused', 'still-watching']),
  title: v.string(),
});

const AppStatsMomentSchema = v.strictObject({
  backdrop: v.string(),
  backdropColor: v.string(),
  code: v.string(),
  dateText: v.string(),
  episodeTitle: v.string(),
  logo: v.string(),
  runtimeText: v.string(),
  seriesId: v.number(),
  still: v.string(),
  title: v.string(),
});

const AppStatsFinishedItemSchema = v.strictObject({
  backdrop: v.string(),
  backdropColor: v.string(),
  facts: v.array(v.string()),
  finishedDateText: v.string(),
  logo: v.string(),
  runtimeText: v.string(),
  seriesId: v.number(),
  title: v.string(),
});

const AppStatsDayCellSchema = v.strictObject({
  date: v.string(),
  step: v.number(),
});

const AppStatsPosterSchema = v.strictObject({
  poster: v.string(),
  seriesId: v.number(),
  title: v.string(),
});

const AppStatsGenreRowSchema = v.strictObject({
  count: v.number(),
  fraction: v.number(),
  name: v.string(),
  /** Always '', for the builds that require it */
  slug: v.literal(''),
});

const AppStatsUsedServiceSchema = v.strictObject({
  count: v.number(),
  fraction: v.number(),
  logo: v.string(),
  name: v.string(),
  statusKind: v.picklist(['listed', 'not-listed', 'synced']),
  statusLong: v.string(),
  statusShort: v.string(),
  subtitle: v.nullable(v.string()),
  /** Always empty, for the builds that require it: `subtitle` names them */
  topShows: v.pipe(v.array(v.string()), v.length(0)),
});

const AppStatsUnusedServiceSchema = v.strictObject({
  logo: v.string(),
  name: v.string(),
  statusLong: v.string(),
  statusShort: v.string(),
});

const AppStatsCountryRowSchema = v.strictObject({
  code: v.string(),
  count: v.number(),
  name: v.string(),
});

const AppStatsPopularUnwatchedSchema = v.strictObject({
  backdropColor: v.string(),
  /** "Drama · 10 episodes"; '' when TMDB has neither */
  meta: v.string(),
  poster: v.string(),
  seriesId: v.number(),
  title: v.string(),
  /** Always '', for the builds that require it */
  year: v.literal(''),
});

/**
 * `GET /api/app/u/[username]/stats/[year]` (public, viewer-blind). A section
 * is null when its read failed; `biggestNight` and `newOrBack` also when the
 * year has none.
 */
export const AppProfileStatsSchema = v.strictObject({
  biggestNight: v.nullable(
    v.strictObject({
      alsoBigText: v.nullable(v.string()),
      backdrop: v.string(),
      backdropColor: v.string(),
      bingeText: v.nullable(v.string()),
      countText: v.string(),
      dateText: v.string(),
      logo: v.string(),
      nightLine: v.string(),
      range: v.string(),
      runtimeText: v.string(),
      seriesId: v.number(),
      title: v.string(),
    }),
  ),
  countries: v.nullable(
    v.strictObject({
      items: v.array(AppStatsCountryRowSchema),
      totalCount: v.number(),
    }),
  ),
  /** Part of it didn't load: the app keeps the good copy it has */
  degraded: v.boolean(),
  empty: v.boolean(),
  everyDay: v.nullable(
    v.strictObject({
      activeDays: v.number(),
      busiestDayText: v.nullable(v.string()),
      busiestWeekText: v.nullable(v.string()),
      days: v.array(AppStatsDayCellSchema),
      streakText: v.nullable(v.string()),
    }),
  ),
  finished: v.nullable(
    v.strictObject({
      items: v.array(AppStatsFinishedItemSchema),
      totalCount: v.number(),
    }),
  ),
  firstAndLast: v.nullable(
    v.strictObject({
      first: v.nullable(AppStatsMomentSchema),
      last: v.nullable(AppStatsMomentSchema),
    }),
  ),
  genres: v.nullable(v.array(AppStatsGenreRowSchema)),
  glance: v.nullable(
    v.strictObject({
      currentWeekIndex: v.nullable(v.number()),
      headline: v.nullable(v.string()),
      peakWeekIndex: v.nullable(v.number()),
      sentence: v.string(),
      streakBracket: v.nullable(
        v.strictObject({
          endWeek: v.number(),
          label: v.string(),
          startWeek: v.number(),
        }),
      ),
      tiles: v.array(AppStatsTileSchema),
      weeklyCounts: v.array(v.number()),
    }),
  ),
  hasShareCard: v.boolean(),
  identity: AppProfileIdentitySchema,
  isCurrentYear: v.boolean(),
  latestNonEmptyYear: v.nullable(v.number()),
  newOrBack: v.nullable(
    v.strictObject({
      backCount: v.number(),
      backPosters: v.array(AppStatsPosterSchema),
      firstTimeCount: v.number(),
      firstTimePosters: v.array(AppStatsPosterSchema),
    }),
  ),
  popularUnwatched: v.nullable(v.array(AppStatsPopularUnwatchedSchema)),
  services: v.nullable(
    v.strictObject({
      unused: v.array(AppStatsUnusedServiceSchema),
      used: v.array(AppStatsUsedServiceSchema),
      usedCount: v.number(),
    }),
  ),
  shareCardPath: v.nullable(v.string()),
  shows: v.nullable(
    v.strictObject({
      items: v.array(AppStatsShowRowSchema),
      totalCount: v.number(),
    }),
  ),
  when: v.nullable(
    v.strictObject({
      bulkNote: v.nullable(v.string()),
      daytimeText: v.nullable(v.string()),
      headline: v.nullable(v.string()),
      hours: v.array(v.number()),
      nightShareText: v.nullable(v.string()),
      weekdays: v.array(v.number()),
    }),
  ),
  year: v.number(),
  years: v.array(AppStatsYearSummarySchema),
});

export type AppProfileStats = v.InferOutput<typeof AppProfileStatsSchema>;
