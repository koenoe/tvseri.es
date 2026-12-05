import type { SeriesFacts, SeriesViewerState } from '@tvseri.es/schemas';

import { caughtUpState } from '../series/caughtUp';
import type { CountedSeason } from '../series/episodeKind';
import type { ShowProgress } from '../series/progress';
import { isOver } from '../series/status';
import { seasonCountsOf } from './shared';

/**
 * A series as the viewer's state reads it: the API takes it from TMDB's
 * facts (`viewerStateSeriesOf`), a client from the series answer it keeps,
 * so both work the state out by this one rule
 */
export type ViewerStateSeries = Readonly<{
  /** No more episodes are coming (`isOver`) */
  over: boolean;
  /** The next episode's date (`YYYY-MM-DD`), when one is known */
  nextAirDate: string | null | undefined;
  /** Each season's announced episodes: Continue's "3 of 10" */
  seasons: ReadonlyArray<CountedSeason>;
  /** The viewer's progress (`showProgress`), read only for a show in progress */
  progress: () => Pick<ShowProgress, 'nextUp' | 'seasons'>;
}>;

/** The series the state reads, from TMDB's facts */
export const viewerStateSeriesOf = (
  facts: SeriesFacts,
  progress: ViewerStateSeries['progress'],
): ViewerStateSeries => ({
  nextAirDate: facts.nextEpisodeToAir?.airDate,
  over: isOver(facts),
  progress,
  seasons: facts.seasons,
});

/** Up to date, with the next episode's date when there is one */
const upToDate = (
  series: ViewerStateSeries | undefined,
  onWatchlist: boolean,
): SeriesViewerState => {
  const nextAirDate = series?.nextAirDate;
  return {
    ...(nextAirDate && { nextAirDate }),
    onWatchlist,
    state: 'up-to-date',
  };
};

/**
 * Everything aired is watched, its list not saying which (In progress
 * caught up, or Finished from before Up to date): `caughtUpState`, finished
 * also when the series couldn't be read
 */
const caughtUp = (
  series: ViewerStateSeries | undefined,
  onWatchlist: boolean,
): SeriesViewerState =>
  !series || caughtUpState(series) === 'finished'
    ? { onWatchlist, state: 'finished' }
    : upToDate(series, onWatchlist);

/** What one show's state is worked out from */
type ViewerStateInput = Readonly<{
  inProgress: boolean;
  /** In Up to date: the list says so, series or not */
  upToDate: boolean;
  finished: boolean;
  onWatchlist: boolean;
  /** Absent when it couldn't be read */
  series: ViewerStateSeries | undefined;
}>;

/**
 * The viewer's relationship with one show (`SeriesViewerState`), pure: an
 * in-progress show's next episode is its first open one (`showProgress`'s
 * `nextUp`, the profile's Up next rule too), so this and Continue watching
 * agree
 */
export const seriesViewerState = ({
  finished,
  inProgress,
  onWatchlist,
  series,
  upToDate: isUpToDate,
}: ViewerStateInput): SeriesViewerState => {
  if (inProgress) {
    if (!series) {
      return { onWatchlist, state: 'watching' };
    }
    const progress = series.progress();
    const next = progress.nextUp;
    if (!next) {
      return caughtUp(series, onWatchlist);
    }
    return {
      next: {
        episodeNumber: next.episodeNumber,
        seasonNumber: next.seasonNumber,
      },
      onWatchlist,
      ...seasonCountsOf(series.seasons, progress, next.seasonNumber),
      state: 'watching',
    };
  }
  if (isUpToDate) {
    return upToDate(series, onWatchlist);
  }
  if (finished) {
    return caughtUp(series, onWatchlist);
  }
  return { onWatchlist, state: onWatchlist ? 'watchlist' : 'new' };
};
