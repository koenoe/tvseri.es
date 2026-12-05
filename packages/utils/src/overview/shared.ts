import { buildPosterImageUrl } from '../buildImageUrl';
import { episodeMinutes, minutesFor } from '../runtime/minutesFor';
import { type CountedSeason, seasonBounds } from '../series/episodeKind';
import type { ShowProgress } from '../series/progress';
import { isOver } from '../series/status';
import { isStopped } from '../series/stopped';
import { isSetAside as isSetAsideByWait } from '../series/wait';
import type { EpisodeRef, ShowState } from './showState';

/** Coming up's window, in days: tickets, a premiere's runway */
export const WINDOW_DAYS = 30;

const poster = (state: ShowState) =>
  state.facts.posterPath ? buildPosterImageUrl(state.facts.posterPath) : '';

export const identity = (state: ShowState) => ({
  posterImage: poster(state),
  seriesId: state.facts.id,
  slug: state.facts.slug,
  title: state.facts.title,
});

export const seasonTotal = (state: ShowState, season: number) =>
  seasonBounds(state.facts.seasons, season).count;

/**
 * "3 of 15": a season's aired regular episodes watched, of its announced
 * ones (`seasonBounds`; 0 for a season the series doesn't list). From the
 * seasons and the progress alone, so a client counts as the API does.
 */
export const seasonCountsOf = (
  seasons: ReadonlyArray<CountedSeason>,
  progress: Pick<ShowProgress, 'seasons'>,
  season: number,
) => ({
  seasonTotal: seasonBounds(seasons, season).count,
  seasonWatched:
    progress.seasons.find((counts) => counts.seasonNumber === season)
      ?.watched ?? 0,
});

export const seasonUnwatched = (state: ShowState, season: number) =>
  state.unwatched.filter((episode) => episode.season === season);

export const seasonToWatch = (state: ShowState, season: number) =>
  seasonUnwatched(state, season).length;

/** Minutes these episodes take: their own runtimes summed (`minutesFor`) */
export const minutesOf = (
  state: ShowState,
  episodes: ReadonlyArray<EpisodeRef>,
) => minutesFor(episodes, state.runtimes, state.facts.episodeRuntime);

/** One episode's minutes, null when unknown */
export const minutesOfOne = (state: ShowState, episode: EpisodeRef) =>
  episodeMinutes(state.runtimes, episode, state.facts.episodeRuntime);

/**
 * Waiting for the full season: a sibling of Stopped with an end date. The
 * show leaves every "watch this now" block while its next episode is in the
 * season waited for (`isSetAside`, the one rule shared with the web); it
 * comes back when the season is all out (`waitingSeason`).
 */
export const isWaiting = (state: Pick<ShowState, 'nextUp' | 'waiting'>) =>
  isSetAsideByWait(state.waiting, state.nextUp?.season);

/** Out of every "watch this now" block: stopped, snoozed or waiting */
export const isSetAside = (state: ShowState) =>
  isStopped(state) || state.snoozed || isWaiting(state);

/** Recency: the last watch, or the day a season waited for came out in full */
const recencyOf = (state: ShowState) =>
  Math.max(state.lastWatchedAt ?? 0, state.waited?.until ?? 0);

export const byRecent = (a: ShowState, b: ShowState) =>
  recencyOf(b) - recencyOf(a);

/**
 * The latest episode to air, as Out now reads it; for a show that is over,
 * TMDB's last aired one too (the aired rule counts a cancelled season's
 * undated episodes as aired, so `latest` can't name it)
 */
export const latestOf = (state: ShowState): ShowState['latest'] => {
  const last = state.facts.lastEpisodeToAir;
  if (state.latest || !last?.airDate || !isOver(state.facts)) {
    return state.latest;
  }
  return {
    airDate: last.airDate,
    episode: last.episodeNumber,
    season: last.seasonNumber,
  };
};

/**
 * A season the show's cancellation cut short: its latest episode (`latestOf`)
 * is in it and isn't its last, and TMDB says the show is over
 */
export const isCutShort = (state: ShowState, season: number) => {
  const latest = latestOf(state);
  return (
    latest?.season === season &&
    latest.episode < seasonBounds(state.facts.seasons, season).last &&
    isOver(state.facts)
  );
};
