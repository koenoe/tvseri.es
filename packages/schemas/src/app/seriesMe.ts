import * as v from 'valibot';

import { SERIES_CIRCLE_STATE_ORDER, TASTE_LEVELS } from '../circle-people';
import { ReturnEstimateSchema } from '../return-estimate';
import { AppProviderSchema, AppSeasonToneSchema } from './parts';

/** One fact of the progress line ("6 of 10 watched", "next Fri Nov 13") */
const AppLineFactSchema = v.strictObject({
  /** Drawn with its small line icon (the line with skips, the wait, a stop) */
  icon: v.boolean(),
  kind: v.picklist([
    'allOut',
    'count',
    'left',
    'next',
    'skipped',
    'stopped',
    'toWatch',
    'waiting',
    'watched',
  ]),
  /** The words on a narrow screen, when they differ */
  short: v.nullable(v.string()),
  text: v.string(),
});

/** The bar's episodes in order, same-state neighbours joined */
const AppLineRunSchema = v.strictObject({
  count: v.number(),
  state: v.picklist(['open', 'skipped', 'unaired', 'watched']),
});

/** One proportional segment of a season's mini progress bar in the Season panel */
const AppSeasonSegmentSchema = v.strictObject({
  flex: v.number(),
  kind: v.picklist(['w', 'nd', 'nx', 'na', 'sk', '']),
});

/** A season in the season menu with the viewer's state ("4 of 10", Watched) */
const AppSeasonStateSchema = v.strictObject({
  /** Spoken: "Season 2, all 10 watched" */
  label: v.string(),
  number: v.number(),
  /** Per-episode / merged progress segments matching web `SeasonRow` */
  segments: v.array(AppSeasonSegmentSchema),
  /** "Watched", "4 of 10", "E04 Fri", "2027"; '' for none */
  state: v.string(),
  tone: AppSeasonToneSchema,
});

/** One followed person on this series, closest taste match first */
const AppSeriesCirclePersonSchema = v.strictObject({
  id: v.string(),
  level: v.nullable(v.picklist(TASTE_LEVELS)),
  sharedCount: v.number(),
  /** "34 shared series", the count beside the level */
  sharedLine: v.string(),
  state: v.picklist(SERIES_CIRCLE_STATE_ORDER),
  stopped: v.nullable(
    v.strictObject({ after: v.boolean(), season: v.number() }),
  ),
  username: v.string(),
});

/** One toggle/action key in the Remote's Season / This series sections */
const AppRemoteKeySchema = v.strictObject({
  disabled: v.boolean(),
  label: v.string(),
  latched: v.boolean(),
  meta: v.string(),
});

/** The Remote's live state for this viewer on this series */
const AppSeriesRemoteSchema = v.strictObject({
  next: v.strictObject({
    disabled: v.boolean(),
    episode: v.nullable(
      v.strictObject({ episodeNumber: v.number(), seasonNumber: v.number() }),
    ),
    /** Next season return estimate when caught up on a renewed series with no air date */
    estimate: v.nullable(
      v.strictObject({
        confidence: ReturnEstimateSchema.entries.confidence,
        spoken: v.string(),
        text: v.string(),
      }),
    ),
    label: v.string(),
    meta: v.string(),
    still: v.nullable(v.string()),
  }),
  snooze: v.strictObject({
    disabled: v.boolean(),
    label: v.string(),
    latched: v.boolean(),
    /** Static reason when disabled; empty when active/available (client formats day from `snoozedUntil` or +14d) */
    meta: v.string(),
    /** Epoch ms when snooze ends while snoozed; null otherwise */
    snoozedUntil: v.nullable(v.number()),
  }),
  stop: AppRemoteKeySchema,
  /** Present only while a season is airing a binge-waitable run */
  wait: v.nullable(
    v.strictObject({
      disabled: v.boolean(),
      finaleDate: v.nullable(v.string()),
      label: v.string(),
      latched: v.boolean(),
      meta: v.string(),
      seasonNumber: v.number(),
    }),
  ),
});

/**
 * `GET /api/app/series/:id/me`: the viewer's parts of the series page,
 * composed by the web's own rules: the progress line, the lists, Next up,
 * Your circle, Remote key states and the season the wall opens on.
 */
export const AppSeriesMeSchema = v.strictObject({
  /** Total aired regular episodes */
  airedCount: v.number(),
  /** Every aired regular episode is watched (and at least one aired) */
  allWatched: v.boolean(),
  /**
   * The series page's "Seen … before?" card (`/series/:id`'s `prompt`)
   * asks this viewer: nothing tracked (no regular episode watched or
   * skipped) and never answered. Any mark or answer turns it off for good
   */
  askFirstTracking: v.boolean(),
  /** People the viewer follows who have this series, closest taste match first */
  circle: v.array(AppSeriesCirclePersonSchema),
  lists: v.strictObject({ favourite: v.boolean(), watchlist: v.boolean() }),
  /** "Never ask about earlier episodes" preference for this series */
  neverAskBefore: v.boolean(),
  /** The next episode to watch; null when everything aired is watched or skipped */
  nextUp: v.nullable(
    v.strictObject({ episodeNumber: v.number(), seasonNumber: v.number() }),
  ),
  progress: v.strictObject({
    /** The aired share, 0–100 (100 unless a season airs) */
    aired: v.number(),
    /** A season airs: a tick at `aired`, the rest not aired */
    airing: v.boolean(),
    facts: v.array(AppLineFactSchema),
    /** Spoken: "60% watched: 6 of 10, 2 hours 10 minutes left" */
    label: v.string(),
    /** "76%" */
    percent: v.string(),
    runs: v.array(AppLineRunSchema),
    /** Done (watched + skipped), 0–100 */
    share: v.number(),
  }),
  /** Personalised watch provider (viewer's own services prioritised); null if none or unavailable */
  provider: v.nullable(AppProviderSchema),
  remote: AppSeriesRemoteSchema,
  /** The season the wall opens on: Next up's, else the first */
  season: v.number(),
  seasons: v.array(AppSeasonStateSchema),
  /** Any regular episode watched or skipped */
  started: v.boolean(),
  /** Total watched regular episodes */
  watchedCount: v.number(),
});

export type AppSeriesMe = v.InferOutput<typeof AppSeriesMeSchema>;
