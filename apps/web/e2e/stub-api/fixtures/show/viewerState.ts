import type {
  LibraryCounts,
  SeriesFacts,
  SeriesViewerState,
  WriteState,
} from '@tvseri.es/schemas';
import {
  analyzeShow,
  buildUpNext,
  isOver,
  isSnoozed,
  isStopped,
  lastWatchOf,
  listStateOf,
  seriesViewerState,
  stoppedAtOf,
} from '@tvseri.es/utils';

import {
  catalogueShow,
  episodesOf,
  findShow,
  lastAndNext,
  type StubEpisode,
  type StubShow,
  seasonNumbers,
} from './catalog.ts';
import { libraryIds, progressIn } from './placement.ts';
import { profileStubShow } from './profile-shows.ts';
import { seriesPrefs, seriesWatched, type UserState } from './store.ts';

/*
 * A viewer's state of a show by the API's rules: the "+ Watchlist / Seen
 * it" control's (`GET /me/series-states`) and a write's (`?include=state`).
 */

const markable = (id: number): StubShow | undefined =>
  findShow(id) ?? catalogueShow(id) ?? profileStubShow(id);

export function stateOf(state: UserState, id: number): SeriesViewerState {
  const listed = state.watchlist.has(id);
  const show = markable(id);
  if (!show) {
    return { onWatchlist: listed, state: listed ? 'watchlist' : 'new' };
  }
  const progress = progressIn(state, show);
  const list = listStateOf(progress);
  const { next } = lastAndNext(show);
  const viewer = seriesViewerState({
    finished: list === 'watched',
    inProgress: list === 'in_progress',
    // the API parks a started show's watchlist entry, and no read counts it
    onWatchlist: listed && !progress.started,
    series: {
      nextAirDate: next?.airDate,
      over: isOver({ nextEpisodeToAir: next, status: show.status }),
      progress: () => progress,
      seasons: seasonNumbers(show).map((seasonNumber) => ({
        episodeCount: episodesOf(show, seasonNumber).length,
        seasonNumber,
      })),
    },
    // the stub keeps no Up to date list: caught up is Finished's, and the
    // rule says which by `over`
    upToDate: false,
  });
  // a stop still In progress, as the API says it (`getSeriesStates`)
  return viewer.state === 'watching' && isStopped(seriesPrefs(state, id))
    ? { ...viewer, stopped: true }
    : viewer;
}

const factsEpisode = (episode: StubEpisode | undefined) =>
  episode
    ? {
        airDate: episode.airDate,
        episodeNumber: episode.number,
        runtime: episode.runtime,
        seasonNumber: episode.season,
      }
    : null;

/** The show's stored facts (`SeriesFacts`), from the stub's catalogue */
function factsOf(show: StubShow): SeriesFacts {
  const { last, next } = lastAndNext(show);
  const regular = show.episodes.filter((episode) => episode.season > 0);
  return {
    backdropPath: null,
    episodeRuntime: regular[0]?.runtime ?? null,
    firstAirDate: regular[0]?.airDate ?? '',
    genreIds: [],
    id: show.id,
    imdbId: show.imdbId,
    lastAirDate: last?.airDate ?? '',
    lastEpisodeToAir: factsEpisode(last),
    networks: [],
    nextEpisodeToAir: factsEpisode(next),
    numberOfEpisodes: regular.length,
    originalLanguage: 'en',
    originCountries: [],
    popularity: 0,
    posterPath: show.poster ? `/${show.poster}` : null,
    seasons: seasonNumbers(show)
      .filter((seasonNumber) => seasonNumber > 0)
      .map((seasonNumber) => {
        const episodes = episodesOf(show, seasonNumber);
        return {
          airDate: episodes[0]?.airDate ?? '',
          episodeCount: episodes.length,
          seasonNumber,
        };
      }),
    slug: show.slug,
    status: show.status,
    title: show.title,
    totalRuntime: null,
    type: null,
    voteAverage: 0,
    voteCount: 0,
  };
}

/**
 * `?include=state` (`readWriteState`): the show's shelves, stop and Up next,
 * the library's counts, by the API's rules (`analyzeShow`, `buildUpNext`)
 */
export function writeStateOf(
  state: UserState,
  id: number,
  now: number,
): WriteState {
  const ids = libraryIds(state);
  const started = new Set([...ids.inProgress, ...ids.watched]);
  const stoppedIds = [...state.prefs]
    .filter(([, prefs]) => isStopped(prefs))
    .map(([seriesId]) => seriesId);
  const onWatchlist = ids.watchlist.filter(
    (seriesId) => !started.has(seriesId),
  );
  const watching = ids.inProgress.filter(
    (seriesId) => !stoppedIds.includes(seriesId),
  );
  const counts: LibraryCounts = {
    all: new Set([...ids.favorites, ...started, ...onWatchlist, ...stoppedIds])
      .size,
    favourites: ids.favorites.length,
    finished: ids.watched.length,
    stopped: stoppedIds.length,
    watching: watching.length,
    watchlist: onWatchlist.length,
  };
  const prefs = seriesPrefs(state, id);
  const stopped = isStopped(prefs);
  const inProgress = ids.inProgress.includes(id);
  const watched = [...seriesWatched(state, id).values()];
  const show = markable(id);
  const upNext =
    inProgress && show
      ? (buildUpNext([
          analyzeShow({ facts: factsOf(show), prefs, watched }, now),
        ])[0] ?? null)
      : null;
  return {
    counts,
    series: {
      [String(id)]: {
        factsKnown: show !== undefined,
        inProgress,
        library: {
          favourite: ids.favorites.includes(id),
          finished: ids.watched.includes(id),
          snoozed: inProgress && !stopped && isSnoozed(prefs, now),
          stopped,
          upToDate: false,
          watching: inProgress && !stopped,
          watchlist: onWatchlist.includes(id),
        },
        seriesState: stateOf(state, id),
        stop: {
          at: stoppedAtOf(prefs, lastWatchOf(watched)),
          stopped,
        },
        upNext,
      },
    },
  };
}
