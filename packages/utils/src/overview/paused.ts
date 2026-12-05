import type { PausedItem } from '@tvseri.es/schemas';
import { isSeasonPremiere } from '../series/episodeNumbers';
import { isStopped } from '../series/stopped';
import { DAY_MS } from '../time/utc';
import { byRecent, identity, isWaiting } from './shared';
import { codeOf, type EpisodeRef, type ShowState } from './showState';

const PAUSED_AFTER = 90 * DAY_MS;

/**
 * Whether a show last active at `activeSince` (`activeSinceOf`) is stale
 * enough to ask about: Paused's 3 months. The overview also reads a list
 * item's place (its last watch) by it, so only stale shows are looked at.
 */
export const isStale = (activeSince: number, now: number) =>
  now - activeSince > PAUSED_AFTER;

/** Air dates (`YYYY-MM-DD`) of shows' next episodes, by series id, read from their seasons */
export type NextAirDates = ReadonlyMap<number, string>;

const NO_DATES: NextAirDates = new Map();

/** The next episode is the latest to air, so its date is in the facts */
const nextIsLatest = (state: ShowState) =>
  state.nextUp !== null &&
  state.latest?.season === state.nextUp.season &&
  state.latest.episode === state.nextUp.episode;

/**
 * When the next episode to watch came out, when known: a season's premiere
 * and the latest episode are in the facts; any other episode's date only
 * from its season (`nextAirDates`)
 */
const nextAiredAt = (state: ShowState, nextAirDates: NextAirDates) => {
  const next = state.nextUp;
  if (!next) return Number.NaN;
  const nextAt = { episodeNumber: next.episode, seasonNumber: next.season };
  const date = isSeasonPremiere(nextAt, state.facts.seasons)
    ? state.facts.seasons.find(
        (candidate) => candidate.seasonNumber === next.season,
      )?.airDate
    : nextIsLatest(state)
      ? state.latest?.airDate
      : nextAirDates.get(state.facts.id);
  return date ? Date.parse(date) : Number.NaN;
};

/**
 * When the show last had your attention: the last watch, or the next
 * episode coming out after it (a new season, or the season back from a
 * break: waiting for it is not pausing). Its date unknown, the last watch
 * counts.
 */
const activeSinceOf = (
  state: ShowState,
  lastWatchedAt: number,
  nextAirDates: NextAirDates,
) => {
  const aired = nextAiredAt(state, nextAirDates);
  const since = Math.max(lastWatchedAt, state.waited?.until ?? 0);
  return Number.isNaN(aired) ? since : Math.max(since, aired);
};

/**
 * Whether Paused may ask about the show: never once stopped, while snoozed
 * (an expired snooze asks again: its "back in 3 months") or while it waits
 * for the full season (counted from the binge day after); Keep asks again
 * only once the show was watched after Keep and went stale again
 */
const mayAsk = (
  state: Pick<
    ShowState,
    'lastWatchedAt' | 'nextUp' | 'paused' | 'pausedAt' | 'snoozed' | 'waiting'
  >,
) =>
  !isStopped(state) &&
  !state.snoozed &&
  !isWaiting(state) &&
  (state.paused !== 'keep' ||
    (state.pausedAt ?? 0) < (state.lastWatchedAt ?? 0));

/**
 * Whether reading the next episode's air date (its season, cached) can take
 * the show out of Paused: stale by what the facts know, the next episode's
 * date not in them, and something aired within the 3 months (else no
 * next episode can be recent).
 */
export const needsNextAirDate = (state: ShowState, now: number) => {
  if (state.lastWatchedAt === null || !state.nextUp || !mayAsk(state)) {
    return false;
  }
  if (!isStale(activeSinceOf(state, state.lastWatchedAt, NO_DATES), now)) {
    return false;
  }
  const next = state.nextUp;
  const nextAt = { episodeNumber: next.episode, seasonNumber: next.season };
  if (isSeasonPremiere(nextAt, state.facts.seasons) || nextIsLatest(state)) {
    return false;
  }
  const latest = state.latest?.airDate ?? state.facts.lastEpisodeToAir?.airDate;
  return latest !== undefined && !isStale(Date.parse(latest), now);
};

export const buildPaused = (
  states: ReadonlyArray<ShowState>,
  now: number,
  nextAirDates: NextAirDates = NO_DATES,
): PausedItem[] =>
  states
    .filter((state) => {
      if (state.lastWatchedAt === null || !state.lastWatched) return false;
      const activeSince = activeSinceOf(
        state,
        state.lastWatchedAt,
        nextAirDates,
      );
      if (!isStale(activeSince, now)) return false;
      return mayAsk(state);
    })
    .sort(byRecent)
    .map((state) => ({
      ...identity(state),
      lastWatchedAt: state.lastWatchedAt as number,
      lastWatchedCode: codeOf(state.lastWatched as EpisodeRef),
    }));
