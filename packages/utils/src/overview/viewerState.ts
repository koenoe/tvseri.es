import type { SeriesFacts, SeriesViewerState } from '@tvseri.es/schemas';

import { caughtUpState } from '../series/caughtUp';
import { isOver } from '../series/status';
import { seasonProgress } from './blocks';
import type { ShowState } from './showState';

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
