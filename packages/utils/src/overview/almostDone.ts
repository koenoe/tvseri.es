import type { AlmostDoneItem, Overview } from '@tvseri.es/schemas';
import { seasonBounds } from '../series/episodeKind';
import {
  byRecent,
  identity,
  isSetAside,
  minutesOf,
  seasonTotal,
  seasonToWatch,
  seasonUnwatched,
} from './shared';
import { codeOf, type EpisodeRef, type ShowState } from './showState';

const ALMOST_DONE_MAX = 2;

const isAlmostDone = (done: boolean, toGo: number) =>
  done && toGo >= 1 && toGo <= ALMOST_DONE_MAX;

/** Its next season has aired in full and only one or two are left in it */
export const inAlmostDone = (state: ShowState) => {
  const season = (state.nextUp as EpisodeRef).season;
  return isAlmostDone(state.allOut.has(season), seasonToWatch(state, season));
};

export const buildAlmostDone = (
  states: ReadonlyArray<ShowState>,
): Overview['almostDone'] => {
  const candidates = states
    .filter((state) => state.nextUp && !isSetAside(state))
    .map((state) => {
      const season = (state.nextUp as EpisodeRef).season;
      return {
        // Only a season that has fully aired is close to its end
        done: state.allOut.has(season),
        season,
        state,
        toGo: seasonToWatch(state, season),
      };
    })
    .sort((a, b) => a.toGo - b.toGo || byRecent(a.state, b.state));

  const items: AlmostDoneItem[] = candidates
    .filter(({ done, toGo }) => isAlmostDone(done, toGo))
    .map(({ season, state, toGo }) => {
      const left = seasonUnwatched(state, season);
      const { first } = seasonBounds(state.facts.seasons, season);
      return {
        ...identity(state),
        code: codeOf(state.nextUp as EpisodeRef),
        ...(first === 1 ? {} : { firstEpisodeNumber: first }),
        season,
        seasonTotal: seasonTotal(state, season),
        timeLeftMinutes: minutesOf(state, left),
        toGo,
        unwatchedEpisodes: left.map((episode) => episode.episode),
      };
    });

  // The same rule as the items: a season still airing has no finish in sight
  const closest = candidates.find(
    ({ done, toGo }) => done && toGo > ALMOST_DONE_MAX,
  );
  return {
    closest:
      items.length === 0 && closest
        ? {
            seriesId: closest.state.facts.id,
            title: closest.state.facts.title,
            toGo: closest.toGo,
          }
        : null,
    items,
  };
};
