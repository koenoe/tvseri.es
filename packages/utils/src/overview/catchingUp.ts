import type { CatchingUpItem, PremiereRunway } from '@tvseri.es/schemas';
import { isSeasonPremiere } from '../series/episodeNumbers';
import { DAY_MS, daysBetweenUtc, todayUtc } from '../time/utc';
import { CATCHING_UP_RUN, catchingUpRunOf } from './lanePlace';
import { completeSeason } from './outNow';
import {
  byRecent,
  identity,
  isSetAside,
  minutesOf,
  minutesOfOne,
  WINDOW_DAYS,
} from './shared';
import type { EpisodeRef, ShowState } from './showState';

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
    .flatMap((state) => {
      const run =
        !isSetAside(state) &&
        // Out now says a season that just came out in full first
        !completeSeason(state, now)
          ? catchingUpRunOf({
              allOut: state.allOut,
              progress: state.progress,
              seasons: state.facts.seasons,
            })
          : null;
      return run ? [{ run, state }] : [];
    })
    .sort((a, b) => b.run.waiting - a.run.waiting || byRecent(a.state, b.state))
    .map(({ run, state }) => ({
      ...identity(state),
      ...run,
      episodeRuntimes: state.unwatched
        .slice(0, CATCHING_UP_RUN)
        .map((episode) => minutesOfOne(state, episode) ?? 0),
      runtime: state.facts.episodeRuntime,
      runtimeMinutes: minutesOf(state, state.unwatched),
      runway: runwayOf(state, now),
    }));
