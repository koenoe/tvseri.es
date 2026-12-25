import type { SeriesFacts } from '@tvseri.es/schemas';
import {
  DAY_MS,
  episodeKindOf,
  isOver,
  isStopped,
  type ShowState,
  todayUtc,
} from '@tvseri.es/utils';
import { renewalOfFacts } from '@/lib/nextSeason';

import { type NotifyShow, stateAt } from './shows';

export type MorningNews = Readonly<{ facts: SeriesFacts; season: number }> &
  (
    | Readonly<{
        what: 'finished';
        /** The whole series, with nothing more to come */
        over: boolean;
        episodes: number;
        /** From the first watch to the last; null when one has no date */
        days: number | null;
        /** The season after, when one is coming, with the day it has */
        next: Readonly<{ date: string | null; season: number }> | null;
      }>
    | Readonly<{
        what: 'dated';
        date: string;
        /** The season they finished last, and when */
        finished: Readonly<{ at: number; season: number }> | null;
      }>
  );

/** A series that returned nothing to watch: no wait, no stop, no snooze */
const isCaughtUp = (state: ShowState) =>
  state.nextUp === null && !state.snoozed && !isStopped(state);

/** The season that comes next, dated or not; null when none does */
const comingSeason = (facts: SeriesFacts, now: number) => {
  if (isOver(facts)) {
    return null;
  }
  const next = facts.nextEpisodeToAir;
  if (next?.airDate) {
    return episodeKindOf(next, facts.seasons) === 'season-premiere' &&
      next.airDate > todayUtc(now)
      ? { date: next.airDate, season: next.seasonNumber }
      : null;
  }
  const renewal = renewalOfFacts(facts, now);
  if (!renewal) {
    // None of its seasons has started: its first is coming
    return facts.lastEpisodeToAir ? null : { date: null, season: 1 };
  }
  return {
    date: 'date' in renewal ? renewal.date : null,
    season: renewal.season,
  };
};

/**
 * The season whose date the member could be told: 0 while a series they are
 * caught up on has none, null when there is nothing to wait for (more to
 * watch, a season on now, no more coming). `datedNewsOf` tells it once, when
 * 0 becomes a season: a date that was there already when they caught up is no
 * news.
 */
export const datedSeasonOf = (show: NotifyShow, now: number): number | null => {
  if (!isCaughtUp(stateAt(show, now))) {
    return null;
  }
  const coming = comingSeason(show.facts, now);
  return coming && (coming.date ? coming.season : 0);
};

export const datedNewsOf = (
  show: NotifyShow,
  now: number,
): Extract<MorningNews, { what: 'dated' }> | null => {
  const state = stateAt(show, now);
  const coming = comingSeason(show.facts, now);
  if (!isCaughtUp(state) || !coming?.date) {
    return null;
  }
  return {
    date: coming.date,
    facts: show.facts,
    finished:
      state.lastWatchedAt && state.lastWatched
        ? { at: state.lastWatchedAt, season: state.lastWatched.season }
        : null,
    season: coming.season,
    what: 'dated',
  };
};

/**
 * The season a member just finished, when it is all out: the latest one to
 * have aired. The news is only theirs to hear when a sync filled it in
 * (`wasFilledIn`): who marks it by hand is in the app already.
 */
export const finishedNewsOf = (
  show: NotifyShow,
  now: number,
): Extract<MorningNews, { what: 'finished' }> | null => {
  const state = stateAt(show, now);
  const season = Math.max(
    0,
    ...Object.entries(state.aired).flatMap(([number, count]) =>
      count > 0 ? [Number(number)] : [],
    ),
  );
  if (!isCaughtUp(state) || season === 0 || !state.allOut.has(season)) {
    return null;
  }
  const over = isOver(show.facts);
  const watched = show.watched.filter(({ seasonNumber }) =>
    over ? seasonNumber > 0 : seasonNumber === season,
  );
  if (watched.length === 0) {
    return null;
  }
  const episodes = new Set(
    watched.map((item) => `${item.seasonNumber}:${item.episodeNumber}`),
  );
  const times = watched.map((item) => item.watchedAt);
  return {
    days: watched.some((item) => item.dateUnknown)
      ? null
      : (Math.max(...times) - Math.min(...times)) / DAY_MS,
    episodes: episodes.size,
    facts: show.facts,
    next: comingSeason(show.facts, now),
    over,
    season,
    what: 'finished',
  };
};
