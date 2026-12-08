import * as v from 'valibot';

import { AppConnectedBySchema, AppHomeTileSchema } from './home';
import { AppFactSchema } from './parts';

const AppGetStartedStepSchema = v.strictObject({
  body: v.string(),
  done: v.boolean(),
  kind: v.picklist(['alreadySeen', 'history', 'services']),
  number: v.number(),
  title: v.string(),
});

const AppContinueNextToAirSchema = v.strictObject({
  airDate: v.string(),
  episode: v.number(),
  season: v.number(),
});

const AppContinueItemSchema = v.strictObject({
  /** `YYYY-MM-DD` of this next episode's air date, '' if unknown */
  airDate: v.string(),
  airedCount: v.number(),
  /** Where airing stops in the season, 0-100 (100 when all aired) */
  airedPercent: v.number(),
  /** `YYYY-MM-DD` when a waited weekly season drops in full; null otherwise */
  allOutOn: v.nullable(v.string()),
  backdrop: v.string(),
  backdropColor: v.string(),
  /** "S03E05" */
  code: v.string(),
  /** "7 of 10 out · all out Dec 18" for an airing weekly season; null otherwise */
  dripFact: v.nullable(v.string()),
  episode: v.number(),
  episodeTitle: v.string(),
  hasMoreAiredSeasons: v.boolean(),
  isLatest: v.boolean(),
  /** Epoch ms of the most recent watched episode; null if none */
  lastWatchedAt: v.nullable(v.number()),
  /** "S02E01" of the most recent watched episode; null if none */
  lastWatchedCode: v.nullable(v.string()),
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  /** `YYYY-MM-DD` of next airing episode if known, '' otherwise */
  nextAirDate: v.string(),
  nextSeasonTba: v.boolean(),
  nextToAir: v.nullable(AppContinueNextToAirSchema),
  poster: v.string(),
  runtime: v.number(),
  season: v.number(),
  /** Done in the season (watched or skipped) */
  seasonDone: v.number(),
  seasonFinale: v.boolean(),
  seriesId: v.number(),
  slug: v.string(),
  still: v.string(),
  timeLeftMinutes: v.nullable(v.number()),
  title: v.string(),
  totalCount: v.number(),
  /** Episodes left to watch in the current season */
  toWatch: v.number(),
  watchedCount: v.number(),
});

const AppThisWeekProviderSchema = v.strictObject({
  logo: v.string(),
  name: v.string(),
});

const AppThisWeekItemSchema = v.strictObject({
  airDate: v.string(),
  backdrop: v.string(),
  /** Episode code badge ("S03E05") on episodes/finales; null on premieres */
  code: v.nullable(v.string()),
  color: v.string(),
  episode: v.number(),
  facts: v.array(v.string()),
  isFinale: v.boolean(),
  kind: v.picklist(['episode', 'finale', 'premiere']),
  label: v.string(),
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  meta: v.array(AppFactSchema),
  note: v.nullable(v.string()),
  onWatchlist: v.boolean(),
  poster: v.string(),
  provider: v.nullable(AppThisWeekProviderSchema),
  season: v.number(),
  seriesId: v.number(),
  title: v.string(),
  waiting: v.boolean(),
});

const AppIfYouLikedItemSchema = v.strictObject({
  id: v.number(),
  poster: v.string(),
  reason: v.string(),
  reasonKind: v.nullable(v.picklist(['genre', 'network', 'theme'])),
  title: v.string(),
  year: v.string(),
});

/**
 * `GET /api/app/home/me`: the signed-in viewer's personal Home overlay:
 * Get started / Continue watching, This week for you, Because you watched,
 * More {genre}, If you liked X, personalised Spotlight lines, and library ids
 * for live Watchlist buttons, Watched poster badges, and discovery filtering.
 */
export const AppHomeMeSchema = v.strictObject({
  becauseYouWatched: v.nullable(
    v.strictObject({
      items: v.array(AppHomeTileSchema),
      sourceTitle: v.string(),
      subtitle: v.string(),
      title: v.string(),
    }),
  ),
  connectedBy: v.nullable(AppConnectedBySchema),
  continueWatching: v.nullable(
    v.strictObject({
      count: v.number(),
      items: v.array(AppContinueItemSchema),
    }),
  ),
  day: v.string(),
  getStarted: v.nullable(
    v.strictObject({
      count: v.string(),
      doneCount: v.number(),
      steps: v.array(AppGetStartedStepSchema),
    }),
  ),
  /** Series ids to filter out of discovery rows & Versus pairs */
  hiddenIds: v.array(v.number()),
  ifYouLiked: v.nullable(
    v.strictObject({
      items: v.array(AppIfYouLikedItemSchema),
      source: v.strictObject({
        from: v.string(),
        fromKind: v.picklist(['favorite', 'watched']),
        id: v.number(),
        meta: v.array(AppFactSchema),
        poster: v.string(),
        title: v.string(),
      }),
      subline: v.string(),
      title: v.string(),
    }),
  ),
  /** Series ids currently in progress (for Pick One filtering) */
  inProgressIds: v.array(v.number()),
  moreGenre: v.nullable(
    v.strictObject({
      genreName: v.string(),
      items: v.array(AppHomeTileSchema),
      subtitle: v.string(),
      title: v.string(),
    }),
  ),
  pickOne: v.nullable(v.array(AppHomeTileSchema)),
  /** Series id (stringified) -> personalised Spotlight hook line */
  spotlightLines: v.record(v.string(), v.string()),
  thisWeek: v.array(AppThisWeekItemSchema),
  versusLine: v.nullable(v.string()),
  watchedIds: v.array(v.number()),
  watchlistIds: v.array(v.number()),
});

export type AppHomeMe = v.InferOutput<typeof AppHomeMeSchema>;
