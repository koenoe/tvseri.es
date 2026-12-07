import * as v from 'valibot';

import { AppSeasonToneSchema } from './parts';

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

/** A season in the season menu with the viewer's state ("4 of 10", Watched) */
const AppSeasonStateSchema = v.strictObject({
  /** Spoken: "Season 2, all 10 watched" */
  label: v.string(),
  number: v.number(),
  /** "Watched", "4 of 10", "E04 Fri", "2027"; '' for none */
  state: v.string(),
  tone: AppSeasonToneSchema,
});

/**
 * `GET /api/app/series/:id/me`: the viewer's parts of the series page,
 * composed by the web's own rules: the progress line, the lists, Next up
 * and the season the wall opens on.
 */
export const AppSeriesMeSchema = v.strictObject({
  /**
   * The series page's "Seen … before?" card (`/series/:id`'s `prompt`)
   * asks this viewer: nothing tracked (no regular episode watched or
   * skipped) and never answered. Any mark or answer turns it off for good
   */
  askFirstTracking: v.boolean(),
  lists: v.strictObject({ favourite: v.boolean(), watchlist: v.boolean() }),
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
  /** The season the wall opens on: Next up's, else the first */
  season: v.number(),
  seasons: v.array(AppSeasonStateSchema),
});

export type AppSeriesMe = v.InferOutput<typeof AppSeriesMeSchema>;
