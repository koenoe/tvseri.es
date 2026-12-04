import * as v from 'valibot';

import {
  EPISODE_CODE_PATTERN,
  episodeCode,
  MAX_SEASON_NUMBER,
  parseEpisodeCode,
} from './episode-code';
import { readonlyArray, readonlyObject } from './readonly';

/**
 * An episode code, normalised to `S02E05` (accepts `s2e5`, `S002E005`), so
 * one episode always has one code.
 */
export const EpisodeCodeSchema = v.pipe(
  v.string(),
  v.regex(EPISODE_CODE_PATTERN, 'Expected an episode code like S02E05'),
  v.transform((code) => episodeCode(parseEpisodeCode(code)!)),
);

export type EpisodeCode = v.InferOutput<typeof EpisodeCodeSchema>;

/**
 * Paused shows: Snooze sets the show aside until `snoozedUntil` (read it
 * through `isSnoozed`); Stop takes it out of everything that says "watch
 * this now" (Stopped). Keep, no longer offered, asks again only after new
 * watching; the API still writes it when watching ends a stop or a snooze.
 * Stored rows from before Stopped may still say `'hide'`: read them through
 * `isStopped`.
 */
export const PausedChoiceSchema = v.picklist(['keep', 'snooze', 'stop']);

export type PausedChoice = v.InferOutput<typeof PausedChoiceSchema>;

/**
 * Where a show was stopped: the last regular episode watched and when
 * ("S02E03 · Dec 2026"). Recorded by the API at the press, so a later
 * import or sync can't move it; kept after the stop ends, so read it only
 * while `isStopped`.
 */
const StoppedAtSchema = readonlyObject({
  /** epoch ms */
  at: v.number(),
  code: EpisodeCodeSchema,
});

export type StoppedAt = v.InferOutput<typeof StoppedAtSchema>;

/**
 * Wait for the full season: one season held out of everything that says
 * "watch this now" until all of it is out (`waitingSeason`)
 */
const WaitSeasonSchema = readonlyObject({
  /** When it was chosen (epoch ms): a later watch of the season ends it */
  at: v.number(),
  season: v.number(),
  /** The binge day when it was chosen (`YYYY-MM-DD`), null when not dated: "Moved from Dec 18" */
  until: v.nullable(v.string()),
});

export type WaitSeason = v.InferOutput<typeof WaitSeasonSchema>;

const seriesPrefsEntries = {
  /** When the first-tracking prompt was answered (epoch ms) */
  firstTrackingAnsweredAt: v.nullable(v.number()),
  /** "Never for this show" on "Mark the N before it too?" */
  neverAskBefore: v.boolean(),
  paused: v.nullable(PausedChoiceSchema),
  /** When Keep, Snooze or Stop was chosen (epoch ms) */
  pausedAt: v.nullable(v.number()),
  /** Skipped episodes: not watched, left out of Next up; sorted */
  skipped: readonlyArray(EpisodeCodeSchema),
  /**
   * When a snooze runs out (epoch ms); only with `'snooze'`, so read it
   * through `isSnoozed`. Optional while the web and the API deploy apart.
   */
  snoozedUntil: v.optional(v.nullable(v.number())),
  /** Where the last stop was (`StoppedAt`); outlives the stop, so read it only while `isStopped` */
  stoppedAt: v.nullable(StoppedAtSchema),
  /** Wait for the full season, as stored: it outlives its season, so read it through `waitingSeason` */
  waitSeason: v.nullable(WaitSeasonSchema),
};

/** A user's prefs for one show (`GET /me/series/:id/prefs`) */
export const SeriesPrefsSchema = readonlyObject(seriesPrefsEntries);

export type SeriesPrefs = v.InferOutput<typeof SeriesPrefsSchema>;

/**
 * `PATCH /me/series/:id/prefs`: the prefs as stored; `firstStop` on the
 * member's first stop ever, so its toast says once who sees Stopped
 */
export const UpdatedSeriesPrefsSchema = readonlyObject({
  ...seriesPrefsEntries,
  firstStop: v.optional(v.literal(true)),
});

export type UpdatedSeriesPrefs = v.InferOutput<typeof UpdatedSeriesPrefsSchema>;

/** List status and prefs in one read (`GET /me/series/:id/status`) */
export const SeriesStatusSchema = readonlyObject({
  isFavorited: v.boolean(),
  isWatchlisted: v.boolean(),
  prefs: SeriesPrefsSchema,
});

export type SeriesStatus = v.InferOutput<typeof SeriesStatusSchema>;

const EpisodeCodesSchema = v.pipe(
  v.array(EpisodeCodeSchema),
  v.minLength(1),
  v.maxLength(2000),
);

/**
 * `PATCH /me/series/:id/prefs`: only the fields sent change. `skip` and
 * `unskip` add to / remove from the skipped set (no lost updates across
 * devices); they can't share a code.
 */
export const UpdateSeriesPrefsSchema = v.pipe(
  v.strictObject({
    firstTrackingAnswered: v.optional(v.boolean()),
    neverAskBefore: v.optional(v.boolean()),
    /**
     * `'snooze'` dates `snoozedUntil` and `'stop'` records `stoppedAt` (the
     * API, never the client); both end a wait. `'keep'` is still accepted
     * from a page open since before Snooze.
     */
    paused: v.optional(v.nullable(PausedChoiceSchema)),
    skip: v.optional(EpisodeCodesSchema),
    unskip: v.optional(EpisodeCodesSchema),
    /** The season to wait for (the API dates it), null to stop waiting */
    waitSeason: v.optional(
      v.nullable(
        v.pipe(
          v.number(),
          v.integer(),
          v.minValue(1),
          v.maxValue(MAX_SEASON_NUMBER),
        ),
      ),
    ),
  }),
  v.check((input) => Object.keys(input).length > 0, 'Nothing to update'),
  v.check(
    (input) => !input.skip?.some((code) => input.unskip?.includes(code)),
    'An episode cannot be skipped and unskipped at once',
  ),
);

export type UpdateSeriesPrefs = v.InferOutput<typeof UpdateSeriesPrefsSchema>;
