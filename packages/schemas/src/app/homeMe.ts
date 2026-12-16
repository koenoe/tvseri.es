import * as v from 'valibot';
import { WatchSourceSchema } from '../watch-source';
import {
  AppConnectedBySchema,
  AppHomeSectionSchema,
  AppHomeTileSchema,
} from './home';
import { AppFactSchema } from './parts';
import { AppContinueItemSchema, AppThisWeekItemSchema } from './profileParts';
import { AppSetupSchema } from './welcome';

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
 * One piece of the sync note's line, as the web words it (`syncNoteParts`):
 * plain words, the bold ones, the quiet " · " between them, or the time a
 * quiet sync ran (`clock`: `at`, written on the reader's own clock)
 */
const AppSyncNotePartSchema = v.strictObject({
  /** Epoch ms for `clock`; null otherwise */
  at: v.nullable(v.number()),
  kind: v.picklist(['clock', 'sep', 'strong', 'text']),
  /** '' for `clock` */
  text: v.string(),
});

/**
 * Continue watching's line about the viewer's streaming syncs: last night's
 * episodes, what is left to review, or a service that needs them
 * (`planSyncNote`); in the title row, or alone with nothing in progress
 */
const AppSyncNoteSchema = v.strictObject({
  /**
   * Leads to the viewer's own History instead, filtered by `from` (null for
   * everything); null when it leads to the web
   */
  history: v.nullable(v.strictObject({ from: v.nullable(WatchSourceSchema) })),
  /** The web page it leads to ("/settings/connected-apps?app=bbc") */
  href: v.string(),
  parts: v.array(AppSyncNotePartSchema),
  /** `need`: a service needs the viewer (white, a warning glyph) */
  tone: v.picklist(['calm', 'need']),
});

/**
 * `GET /api/app/home/me`: the signed-in viewer's personal Home overlay:
 * Get started / Continue watching, This week for you, Because you watched,
 * More {genre}, If you liked X, personalised Spotlight lines, Home's sections
 * as the viewer's plan draws them, and library ids for live Watchlist buttons
 * and Watched poster badges.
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
  /** null: nothing to continue. Builds before the welcome draw `getStarted` in its place */
  continueWatching: v.nullable(
    v.strictObject({
      count: v.number(),
      items: v.array(AppContinueItemSchema),
      /**
       * The In progress lane's badge: every series in progress after the
       * Up next one (`count` less that one), the web lane's number
       */
      laneCount: v.number(),
    }),
  ),
  /**
   * Continue watching's read failed: the web's failed row in its place
   * (`Slots`), not an absent row. Never with Get started, which then has
   * the slot
   */
  continueWatchingFailed: v.boolean(),
  day: v.string(),
  getStarted: v.nullable(
    v.strictObject({
      count: v.string(),
      doneCount: v.number(),
      steps: v.array(AppGetStartedStepSchema),
    }),
  ),
  /**
   * Series ids in any of the viewer's lists. The current app filters the
   * shared rows by them; kept until it draws `sections` instead
   */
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
  /** Series ids currently in progress (the current app's Pick one filter, until it draws `sections`) */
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
  /**
   * Home's sections as the viewer's own plan draws them, in the page's
   * order, to stand in for `/home`'s: their finished and watchlisted series
   * left out, the rows refilled, and the series their rows above draw
   * (Continue watching, This week for you) not drawn again, as the web's
   * signed-in Home plans them. A row left with nothing is left out. The
   * viewer's own rows are their own fields.
   */
  sections: v.array(AppHomeSectionSchema),
  /**
   * Finish setting up above Continue watching, and the empty states that
   * lead back into the welcome; null once an app is connected (a sync or
   * Plex) or the member chose Skip & finish
   */
  setup: v.nullable(AppSetupSchema),
  /** Series id (stringified) -> personalised Spotlight hook line */
  spotlightLines: v.record(v.string(), v.string()),
  /** Series ids whose "Seen it before?" prompt is done (watched, in progress, stopped, skipped, or answered; excludes watchlist-only) */
  startedIds: v.array(v.number()),
  /** Null with nothing linked, or nothing to say */
  syncNote: v.nullable(AppSyncNoteSchema),
  /** [] when nothing airs this week */
  thisWeek: v.array(AppThisWeekItemSchema),
  /** This week's read failed: its failed row, not an empty week */
  thisWeekFailed: v.boolean(),
  /** The row's heading: "This week for you" and the line beside it */
  thisWeekHead: v.strictObject({ subtitle: v.string(), title: v.string() }),
  /**
   * The part of `watchedIds` that is Up to date (caught up on a series
   * still running); the rest of `watchedIds` is Finished. A control's own
   * words come from `/me/series-states`
   */
  upToDateIds: v.array(v.number()),
  versusLine: v.nullable(v.string()),
  /** Series ids caught up on: Finished and Up to date together (`upToDateIds` tells them apart) */
  watchedIds: v.array(v.number()),
  watchlistIds: v.array(v.number()),
});

export type AppHomeMe = v.InferOutput<typeof AppHomeMeSchema>;
