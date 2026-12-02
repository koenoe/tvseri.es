import type { Episode } from '@tvseri.es/schemas';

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
  episodeType?: Episode['episodeType'];
}>;

/** Nothing new this long after a season's last aired episode: it is over */
const QUIET_DAYS = 21;

/**
 * A season out in one day is all out only when it is more than a premiere
 * (TMDB lists a two-episode premiere before the rest is dated)
 */
const ONE_DAY_MIN = 3;

type SeasonEnd = Readonly<{
  status: string;
  /** The season's premiere day (`YYYY-MM-DD`): a season out in one day */
  premiere?: string;
  /** Its episode count, for the one-day sign */
  episodeCount?: number;
  /** TMDB's next episode is in a later season */
  laterNext?: boolean;
}>;

/**
 * Whether a season's last episode, on its day, says the season ends there:
 * TMDB marks it the finale, the show has Ended or was Canceled, TMDB's next
 * episode is in a later season, or the season (more than a premiere) came
 * out in one day. The binge day (`bingeDayOf`) reads the same signs ahead
 * of time.
 */
export const endsSeason = (
  episode: Readonly<{ airDate: string | null; episodeType?: string }>,
  show: SeasonEnd,
): boolean =>
  episode.episodeType === 'finale' ||
  hasEndedStatus(show.status) ||
  show.laterNext === true ||
  (Boolean(show.premiere) &&
    (show.episodeCount ?? 0) >= ONE_DAY_MIN &&
    episode.airDate?.slice(0, 10) === show.premiere);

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

/**
 * A season that is all out, and since when: `since` is its day
 * (`YYYY-MM-DD`), null when that was before anything the facts date (a
 * later season has aired)
 */
export type AllOut = Readonly<{ since: string | null }>;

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

const LONG_AGO: AllOut = { since: null };

/**
 * The one rule for "this season is all out" (Almost done, Season complete,
 * Season finale, the binge day, the wait's end; API and web), with the day
 * it became so; null while it isn't.
 *
 * All of its counted episodes aired, and its next episode to air isn't one
 * of its own: TMDB's count trails a running season's newest episodes (S2
 * lists 8 while E09 is next week), and the aired count is capped at it. A
 * next episode of the season that aired already is fine on its finale's day
 * (the facts still name it), not when it lies past the count.
 *
 * And a positive sign it ended, as TMDB may list 4 of 10 (`endsSeason`),
 * or three weeks with nothing new (all out from then; not during a
 * mid-season break). A show that is over (`isOver`) airs no more of its
 * last season, so that season is all out with its count never reached.
 */
export const allOutOf = (season: SeasonAiring, now: number): AllOut | null => {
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
    return LONG_AGO;
  }
  const day = (latest.airDate ?? '').slice(0, 10);
  const signs = {
    episodeCount: season.episodeCount,
    laterNext: (next?.seasonNumber ?? 0) > season.seasonNumber,
    premiere: season.airDate,
    status,
  };
  if (endsSeason(latest, signs)) {
    return { since: day || null };
  }
  if (latest.episodeType === 'mid-season') {
    return null;
  }
  const quiet = day ? addDaysUtc(day, QUIET_DAYS) : '';
  return quiet && hasAiredAt(quiet, now) ? { since: quiet } : null;
};
