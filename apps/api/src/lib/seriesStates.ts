import type {
  SeriesFacts,
  SeriesStates,
  SeriesViewerState,
} from '@tvseri.es/schemas';
import { caughtUpState, isOver } from '@tvseri.es/utils';
import { getLibraryIds } from '@/lib/db/list';
import { getSeriesPrefsMany } from '@/lib/db/prefs';
import { analyzeShow, type ShowState } from '@/lib/overview/analyze';
import { seasonProgress } from '@/lib/overview/blocks';
import { readShowItems } from '@/lib/rollups';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { logWarn } from '@/utils/logWarn';

const NO_PREFS = { paused: null, pausedAt: null, skipped: [] } as const;

/** Up to date, with the next episode's date when TMDB has one */
const upToDate = (
  facts: SeriesFacts | undefined,
  onWatchlist: boolean,
): SeriesViewerState => {
  const nextAirDate = facts?.nextEpisodeToAir?.airDate;
  return {
    ...(nextAirDate && { nextAirDate }),
    onWatchlist,
    state: 'up-to-date',
  };
};

/**
 * Everything aired is watched, its list not saying which (In progress
 * caught up, or Finished from before Up to date): `caughtUpState`, finished
 * also when the facts couldn't be read
 */
const caughtUp = (
  facts: SeriesFacts | undefined,
  onWatchlist: boolean,
): SeriesViewerState =>
  !facts || caughtUpState({ over: isOver(facts) }) === 'finished'
    ? { onWatchlist, state: 'finished' }
    : upToDate(facts, onWatchlist);

/** What one show's state is worked out from */
type ViewerStateInput = Readonly<{
  inProgress: boolean;
  /** In Up to date: the list says so, facts or not */
  upToDate: boolean;
  finished: boolean;
  onWatchlist: boolean;
  /** Absent when they couldn't be read */
  facts: SeriesFacts | undefined;
  /** In progress only: the show as the profile's Up next reads it */
  show: (facts: SeriesFacts) => ShowState;
}>;

/**
 * The viewer's relationship with one show (`SeriesViewerState`), pure: an
 * in-progress show's next episode is the profile's Up next rule
 * (`analyzeShow`, through `show`), so this and Continue watching agree
 */
export const seriesViewerState = ({
  facts,
  finished,
  inProgress,
  onWatchlist,
  show: stateOfShow,
  upToDate: isUpToDate,
}: ViewerStateInput): SeriesViewerState => {
  if (inProgress) {
    if (!facts) {
      return { onWatchlist, state: 'watching' };
    }
    const show = stateOfShow(facts);
    if (!show.nextUp) {
      return caughtUp(facts, onWatchlist);
    }
    return {
      next: {
        episodeNumber: show.nextUp.episode,
        seasonNumber: show.nextUp.season,
      },
      onWatchlist,
      ...seasonProgress(show, show.nextUp.season),
      state: 'watching',
    };
  }
  if (isUpToDate) {
    return upToDate(facts, onWatchlist);
  }
  if (finished) {
    return caughtUp(facts, onWatchlist);
  }
  return { onWatchlist, state: onWatchlist ? 'watchlist' : 'new' };
};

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
    return seriesViewerState({
      facts: facts.get(id),
      finished: finished.has(id),
      inProgress: inProgress.has(id),
      onWatchlist: watchlist.has(id),
      show: (showFacts) =>
        analyzeShow(
          {
            facts: showFacts,
            prefs: prefs.get(id) ?? NO_PREFS,
            watched: watched.get(id) ?? [],
          },
          now,
        ),
      upToDate: upToDateIds.has(id),
    });
  };

  return {
    states: Object.fromEntries(ids.map((id) => [String(id), stateOf(id)])),
  };
};
