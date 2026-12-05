import { CATCHING_UP_MIN } from '@tvseri.es/constants';
import type { CatchingUpItem, PremiereRunway } from '@tvseri.es/schemas';
import { isSeasonPremiere } from '../series/episodeNumbers';
import { DAY_MS, daysBetweenUtc, todayUtc } from '../time/utc';
import { inAlmostDone } from './almostDone';
import { completeSeason } from './outNow';
import {
  byRecent,
  identity,
  isSetAside,
  minutesOf,
  minutesOfOne,
  WINDOW_DAYS,
} from './shared';
import { codeOf, type EpisodeRef, type ShowState } from './showState';

const runwayOf = (state: ShowState, now: number): PremiereRunway | null => {
  const next = state.facts.nextEpisodeToAir;
  if (next?.airDate && isSeasonPremiere(next, state.facts.seasons)) {
    const daysToGo = daysBetweenUtc(todayUtc(now), next.airDate);
    if (daysToGo >= 0 && daysToGo <= WINDOW_DAYS) {
      return {
        date: next.airDate,
        daysToGo,
        season: next.seasonNumber,
        state: 'upcoming',
      };
    }
  }

  const waitingSeason = (state.nextUp as EpisodeRef).season;
  const premiered = state.facts.seasons.find(
    (season) =>
      season.seasonNumber > waitingSeason &&
      season.airDate &&
      (state.aired[season.seasonNumber] ?? 0) > 0 &&
      now - Date.parse(season.airDate) <= WINDOW_DAYS * DAY_MS,
  );
  return premiered
    ? {
        date: premiered.airDate,
        daysToGo: 0,
        season: premiered.seasonNumber,
        state: 'out',
      }
    : null;
};

export const buildCatchingUp = (
  states: ReadonlyArray<ShowState>,
  now: number,
): CatchingUpItem[] =>
  states
    .filter(
      (state) =>
        !isSetAside(state) &&
        state.nextUp &&
        state.unwatched.length >= CATCHING_UP_MIN &&
        // Almost done says it first: one block per show
        !inAlmostDone(state) &&
        !completeSeason(state, now),
    )
    .sort((a, b) => b.unwatched.length - a.unwatched.length || byRecent(a, b))
    .map((state) => ({
      ...identity(state),
      episodeRuntimes: state.unwatched
        .slice(0, 8)
        .map((episode) => minutesOfOne(state, episode) ?? 0),
      episodes: state.unwatched.slice(0, 8).map(codeOf),
      nextUp: codeOf(state.nextUp as EpisodeRef),
      runtime: state.facts.episodeRuntime,
      runtimeMinutes: minutesOf(state, state.unwatched),
      runway: runwayOf(state, now),
      waiting: state.unwatched.length,
    }));
