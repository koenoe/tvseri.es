import { addDaysUtc, startOfDayUtc } from '../time/utc';
import { firstEpisodeOf } from './episodeNumbers';
import { hasEndedStatus, isOver } from './status';

/**
 * The one air-day rule (API and web): an episode, season or show counts as
 * aired from the start of its air date in UTC, the day TMDB lists. No date
 * (or one that doesn't parse) is never aired.
 */
export const hasAiredAt = (
  airDate: string | null | undefined,
  now: number,
): boolean => {
  const at = airDate ? Date.parse(airDate) : Number.NaN;
  return !Number.isNaN(at) && startOfDayUtc(at) <= now;
};

/** An episode TMDB names as the show's last or next to air */
export type AiringEpisode = Readonly<{
  seasonNumber: number;
  episodeNumber: number;
  airDate: string | null;
  /** TMDB's mark: `finale` on a season's (or the show's) last episode */
  episodeType?: 'finale' | 'mid-season';
}>;

/** Nothing new this long after a season's last aired episode: it is over */
const QUIET_DAYS = 21;

/**
 * Whether a season's last episode, on its day, says the season ends there:
 * TMDB marks it the finale, the show has Ended or was Canceled, or the
 * season came out in one day (its premiere's day). The binge day
 * (`bingeDayOf`) reads the same signs ahead of time.
 */
export const endsSeason = (
  episode: Readonly<{ airDate: string | null; episodeType?: string }>,
  show: Readonly<{ status: string; premiere?: string }>,
): boolean =>
  episode.episodeType === 'finale' ||
  hasEndedStatus(show.status) ||
  (Boolean(show.premiere) && episode.airDate?.slice(0, 10) === show.premiere);

export type SeasonAiring = Readonly<{
  seasonNumber: number;
  episodeCount: number;
  firstEpisodeNumber?: number;
  /** Its premiere's day (`YYYY-MM-DD`): a season out in one day is all out */
  airDate?: string;
  /** Its aired episodes (the aired rule) */
  airedCount: number;
  /** The show's last episode to air (TMDB's `last_episode_to_air`) */
  last?: AiringEpisode | null;
  /** The show's next episode to air (TMDB's `next_episode_to_air`) */
  next: AiringEpisode | null;
  /** TMDB's show status (Returning Series, Ended, Canceled…) */
  status?: string;
}>;

/** The season's latest aired episode TMDB names: today's next, else its last */
const latestNamed = (season: SeasonAiring, now: number) => {
  const { last, next } = season;
  if (
    next?.seasonNumber === season.seasonNumber &&
    hasAiredAt(next.airDate, now)
  ) {
    return next;
  }
  return last ?? null;
};

/**
 * The one rule for "this season is all out" (Almost done, Season complete,
 * Season finale, the binge day; API and web), as the day it became so:
 * `YYYY-MM-DD`, '' when it was long before what the facts date (a later
 * season has aired), null while it isn't.
 *
 * All of its counted episodes aired, and its next episode to air isn't one
 * of its own: TMDB's count trails a running season's newest episodes (S2
 * lists 8 while E09 is next week), and the aired count is capped at it. A
 * next episode of the season that aired already is fine on its finale's day
 * (the facts still name it), not when it lies past the count.
 *
 * And a positive sign it ended, as TMDB may list 4 of 10: the last is
 * marked the finale, the show Ended or was Canceled, the season came out in
 * one day, or three weeks passed with nothing new (all out from then).
 * A show that is over (`isOver`) airs no more of its last season, so that
 * season is all out with its count never reached.
 */
export const allOutDay = (season: SeasonAiring, now: number): string | null => {
  const { next } = season;
  const status = season.status ?? '';
  const latest = latestNamed(season, now);
  if (season.episodeCount <= 0) {
    return null;
  }
  if (next?.seasonNumber === season.seasonNumber) {
    const last = firstEpisodeOf(season) + season.episodeCount - 1;
    if (!hasAiredAt(next.airDate, now) || next.episodeNumber > last) {
      return null;
    }
  }
  const cutShort =
    isOver({ nextEpisodeToAir: next, status }) &&
    latest?.seasonNumber === season.seasonNumber;
  if (season.airedCount < season.episodeCount && !cutShort) {
    return null;
  }
  // A later season aired, or the facts date no episode of it (a special
  // last, TMDB stuck on an earlier season): the aired count reached its
  // count only by the floor's signs (a later season started, the show
  // ended), so it is all out since before what the facts date
  if (!latest || latest.seasonNumber !== season.seasonNumber) {
    return '';
  }
  const day = (latest.airDate ?? '').slice(0, 10);
  if (endsSeason(latest, { premiere: season.airDate, status })) {
    return day;
  }
  const quiet = day ? addDaysUtc(day, QUIET_DAYS) : '';
  return quiet && hasAiredAt(quiet, now) ? quiet : null;
};

export const isSeasonFullyAired = (season: SeasonAiring, now: number) =>
  allOutDay(season, now) !== null;
