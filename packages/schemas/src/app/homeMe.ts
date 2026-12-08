import * as v from 'valibot';

import { AppConnectedBySchema, AppHomeTileSchema } from './home';
import { AppFactSchema } from './parts';
import { AppContinueItemSchema, AppThisWeekItemSchema } from './profileParts';

const AppGetStartedStepSchema = v.strictObject({
  body: v.string(),
  done: v.boolean(),
  kind: v.picklist(['alreadySeen', 'history', 'services']),
  number: v.number(),
  title: v.string(),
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
  /** Series ids whose "Seen it before?" prompt is done (watched, in progress, stopped, skipped, or answered; excludes watchlist-only) */
  startedIds: v.array(v.number()),
  thisWeek: v.array(AppThisWeekItemSchema),
  versusLine: v.nullable(v.string()),
  watchedIds: v.array(v.number()),
  watchlistIds: v.array(v.number()),
});

export type AppHomeMe = v.InferOutput<typeof AppHomeMeSchema>;
