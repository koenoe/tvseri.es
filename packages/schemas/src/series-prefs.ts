import * as v from 'valibot';

import {
  EPISODE_CODE_PATTERN,
  episodeCode,
  MAX_SEASON_NUMBER,
  parseEpisodeCode,
} from './episode-code';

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

/** Paused shows: Keep asks again only after new watching; Hide hides it */
export const PausedChoiceSchema = v.picklist(['keep', 'hide']);

export type PausedChoice = v.InferOutput<typeof PausedChoiceSchema>;

/**
 * Wait for the full season: one season held out of everything that says
 * "watch this now" until all of it is out (`waitingSeason`)
 */
export type WaitSeason = Readonly<{
  season: number;
  /** The binge day when it was chosen (`YYYY-MM-DD`), null when not dated: "Moved from Dec 18" */
  until: string | null;
  /** When it was chosen (epoch ms): a later watch of the season ends it */
  at: number;
}>;

/** A user's prefs for one show (`GET /me/series/:id/prefs`) */
export type SeriesPrefs = Readonly<{
  /** Skipped episodes: not watched, left out of Next up; sorted */
  skipped: ReadonlyArray<EpisodeCode>;
  /** When the first-tracking prompt was answered (epoch ms) */
  firstTrackingAnsweredAt: number | null;
  /** "Never for this show" on "Mark the N before it too?" */
  neverAskBefore: boolean;
  paused: PausedChoice | null;
  /** When Keep/Hide was chosen (epoch ms) */
  pausedAt: number | null;
  /** Wait for the full season, as stored: it outlives its season, so read it through `waitingSeason` */
  waitSeason: WaitSeason | null;
}>;

/** List status and prefs in one read (`GET /me/series/:id/status`) */
export type SeriesStatus = Readonly<{
  isFavorited: boolean;
  isWatchlisted: boolean;
  prefs: SeriesPrefs;
}>;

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
