import * as v from 'valibot';

import { AppHomeTileSchema } from './home';
import { AppFactSchema } from './parts';

const AppGetStartedStepSchema = v.strictObject({
  body: v.string(),
  done: v.boolean(),
  kind: v.picklist(['alreadySeen', 'history', 'services']),
  number: v.number(),
  title: v.string(),
});

const AppContinueItemSchema = v.strictObject({
  airedCount: v.number(),
  backdrop: v.string(),
  backdropColor: v.string(),
  /** "S03E05" */
  code: v.string(),
  episode: v.number(),
  episodeTitle: v.string(),
  /** Epoch ms of the most recent watched episode; null if none */
  lastWatchedAt: v.nullable(v.number()),
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  /** `YYYY-MM-DD` of next airing episode if known, '' otherwise */
  nextAirDate: v.string(),
  poster: v.string(),
  runtime: v.number(),
  season: v.number(),
  seriesId: v.number(),
  slug: v.string(),
  still: v.string(),
  title: v.string(),
  totalCount: v.number(),
  watchedCount: v.number(),
});

const AppThisWeekItemSchema = v.strictObject({
  airDate: v.string(),
  backdrop: v.string(),
  color: v.string(),
  episode: v.number(),
  facts: v.array(v.string()),
  isFinale: v.boolean(),
  label: v.string(),
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  meta: v.array(AppFactSchema),
  poster: v.string(),
  season: v.number(),
  seriesId: v.number(),
  title: v.string(),
});

const AppIfYouLikedItemSchema = v.strictObject({
  id: v.number(),
  poster: v.string(),
  reason: v.string(),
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
        id: v.number(),
        poster: v.string(),
        title: v.string(),
      }),
      subline: v.string(),
      title: v.string(),
    }),
  ),
  moreGenre: v.nullable(
    v.strictObject({
      genreName: v.string(),
      items: v.array(AppHomeTileSchema),
      subtitle: v.string(),
      title: v.string(),
    }),
  ),
  /** Series id (stringified) -> personalised Spotlight hook line */
  spotlightLines: v.record(v.string(), v.string()),
  thisWeek: v.array(AppThisWeekItemSchema),
  versusLine: v.nullable(v.string()),
  watchedIds: v.array(v.number()),
  watchlistIds: v.array(v.number()),
});

export type AppHomeMe = v.InferOutput<typeof AppHomeMeSchema>;
