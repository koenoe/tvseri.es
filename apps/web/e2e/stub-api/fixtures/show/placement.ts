import type { LibraryIds } from '@tvseri.es/schemas';
import { listStateOf, type ShowProgress, showProgress } from '@tvseri.es/utils';

import {
  allShows,
  episodesOf,
  type StubShow,
  seasonNumbers,
  TODAY,
} from './catalog.ts';
import { episodeCode, seriesPrefs, type UserState } from './store.ts';

/*
 * Where the API's rules place a viewer's shows. Apart from `store.ts`: the
 * auth stub imports the store for its viewers and runs without the stub
 * API's resolve hook, which `@tvseri.es/utils`' extensionless imports need.
 */

/**
 * The viewer's progress in a show by the API's shared rule (`showProgress`):
 * each season's aired count as the stub's series answer gives it
 * (`toSeason`), and the viewer's watched and skipped codes
 */
export const progressIn = (state: UserState, show: StubShow): ShowProgress =>
  showProgress({
    seasons: seasonNumbers(show).map((seasonNumber) => ({
      airedCount: episodesOf(show, seasonNumber).filter(
        (episode) => episode.airDate <= TODAY,
      ).length,
      seasonNumber,
    })),
    skipped: seriesPrefs(state, show.id).skipped,
    watched: [...(state.watched.get(show.id)?.values() ?? [])].map((item) =>
      episodeCode(item.seasonNumber, item.episodeNumber),
    ),
  });

export const libraryIds = (state: UserState): LibraryIds => {
  const watched = new Set<number>(state.extraWatched);
  const inProgress = new Set<number>();
  for (const show of allShows()) {
    // The API's list rule (`listStateOf`): skips count as done
    const list = listStateOf(progressIn(state, show));
    if (list === 'watched') {
      watched.add(show.id);
    } else if (list === 'in_progress') {
      inProgress.add(show.id);
    }
  }
  const sorted = (ids: Iterable<number>) => [...ids].sort((a, b) => a - b);
  return {
    favorites: sorted(state.favorites.keys()),
    inProgress: sorted(inProgress),
    watched: sorted(watched),
    watchlist: sorted(state.watchlist.keys()),
  };
};
