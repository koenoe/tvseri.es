import type {
  SeriesFacts,
  SeriesStates,
  SeriesViewerState,
} from '@tvseri.es/schemas';
import {
  analyzeShow,
  isStopped,
  seriesViewerState,
  viewerStateSeriesOf,
} from '@tvseri.es/utils';
import { getLibraryIds } from '@/lib/db/list';
import { getSeriesPrefsMany } from '@/lib/db/prefs';
import { readShowItems } from '@/lib/rollups';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { logWarn } from '@/utils/logWarn';

const NO_PREFS = { paused: null, pausedAt: null, skipped: [] } as const;

/**
 * The viewer's relationship with each asked show, from their list placement
 * (`getLibraryIds`: one keys-only Query for any number of ids). Only the
 * shows they have started cost more: facts for those in progress or
 * finished, and prefs and watched items (summaries) for those in progress,
 * read side by side.
 */
export const getSeriesStates = async (
  userId: string,
  ids: ReadonlyArray<number>,
  now: number,
): Promise<SeriesStates> => {
  const library = await getLibraryIds(userId);
  const inProgress = new Set(library.inProgress);
  const upToDateIds = new Set(library.upToDate);
  // caught up: Finished and Up to date both
  const finished = new Set(library.watched);
  const watchlist = new Set(library.watchlist);

  const watching = ids.filter((id) => inProgress.has(id));
  const started = ids.filter((id) => inProgress.has(id) || finished.has(id));

  const [facts, prefs, watched] = await Promise.all([
    getSeriesFacts(started).catch((error: unknown) => {
      logWarn('Series states: facts read failed, answering without', error);
      return new Map<number, SeriesFacts>();
    }),
    getSeriesPrefsMany(userId, watching),
    readShowItems(userId, watching),
  ]);

  const stateOf = (id: number): SeriesViewerState => {
    const state = viewerStateOf(id);
    // a stop still In progress (Stopped after…): its place is where it is
    // up to. Its prefs are read for every show In progress already
    return state.state === 'watching' && isStopped(prefs.get(id))
      ? { ...state, stopped: true }
      : state;
  };

  const viewerStateOf = (id: number): SeriesViewerState => {
    const showFacts = facts.get(id);
    return seriesViewerState({
      finished: finished.has(id),
      inProgress: inProgress.has(id),
      onWatchlist: watchlist.has(id),
      series:
        showFacts &&
        viewerStateSeriesOf(
          showFacts,
          () =>
            analyzeShow(
              {
                facts: showFacts,
                prefs: prefs.get(id) ?? NO_PREFS,
                watched: watched.get(id) ?? [],
              },
              now,
            ).progress,
        ),
      upToDate: upToDateIds.has(id),
    });
  };

  return {
    states: Object.fromEntries(ids.map((id) => [String(id), stateOf(id)])),
  };
};
