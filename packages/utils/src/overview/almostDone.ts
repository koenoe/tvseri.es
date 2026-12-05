import type { AlmostDoneItem, Overview } from '@tvseri.es/schemas';
import { ALMOST_DONE_MAX, almostDonePlaceOf } from './lanePlace';
import {
  byRecent,
  identity,
  isSetAside,
  minutesOf,
  seasonToWatch,
  seasonUnwatched,
} from './shared';
import type { EpisodeRef, ShowState } from './showState';

/** The shared rule (`almostDonePlaceOf`) on a show's state */
const almostDonePlace = (state: ShowState) =>
  almostDonePlaceOf({
    allOut: state.allOut,
    progress: state.progress,
    seasons: state.facts.seasons,
  });

export const buildAlmostDone = (
  states: ReadonlyArray<ShowState>,
): Overview['almostDone'] => {
  const shown = states
    .filter((state) => state.nextUp && !isSetAside(state))
    .map((state) => {
      const season = (state.nextUp as EpisodeRef).season;
      return {
        // Only a season that has fully aired is close to its end
        done: state.allOut.has(season),
        place: almostDonePlace(state),
        state,
        toGo: seasonToWatch(state, season),
      };
    })
    .sort((a, b) => a.toGo - b.toGo || byRecent(a.state, b.state));

  const items: AlmostDoneItem[] = shown.flatMap(({ place, state }) =>
    place
      ? [
          {
            ...identity(state),
            ...place,
            timeLeftMinutes: minutesOf(
              state,
              seasonUnwatched(state, place.season),
            ),
          },
        ]
      : [],
  );

  // The same rule as the items: a season still airing has no finish in sight
  const closest = shown.find(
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
