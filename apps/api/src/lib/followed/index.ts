import type {
  ComingUpItem,
  SeriesPrefs,
  WaitingForItem,
} from '@tvseri.es/schemas';
import { isStopped } from '@tvseri.es/utils';

import { getAllListItems } from '@/lib/db/list';
import { fetchTvSeriesWatchProvider } from '@/lib/tmdb/watchProviders';
import { orLeaveOut } from '@/utils/orLeaveOut';

/**
 * The most recent In progress shows (by their place: the last watch) a
 * profile read works through in full: the overview's blocks, the calendar,
 * the Season ledger. Each costs a facts, prefs and summary read, and its
 * facts may cost a TMDB call when cold.
 */
export const MAX_IN_PROGRESS = 60;
const MAX_WATCHLIST = 100;

/**
 * The In progress shows the profile reads, most recent first: the first
 * `MAX_IN_PROGRESS`, or up to `limit` (the overview's Paused looks further).
 * The list is one Query either way.
 */
export const readInProgress = async (userId: string, limit = MAX_IN_PROGRESS) =>
  (
    await getAllListItems({
      listId: 'IN_PROGRESS',
      sortDirection: 'desc',
      userId,
    })
  ).slice(0, limit);

/** The watchlist shows Coming up and the calendar follow */
export const readWatchlist = async (userId: string) =>
  (
    await getAllListItems({
      listId: 'WATCHLIST',
      sortDirection: 'desc',
      userId,
    })
  ).slice(0, MAX_WATCHLIST);

/** A show Coming up and the calendar follow, and why */
export type FollowedShow =
  | Readonly<{ from: 'in-progress' | 'watchlist'; seriesId: number }>
  | Readonly<{ from: 'finished'; item: WaitingForItem; seriesId: number }>;

/**
 * The shows Coming up and the calendar follow, in Coming up's order: in
 * progress, then the watchlist, then the finished shows that come back. A
 * show is in once, as its first entry. A stopped show is in none, whichever
 * list holds it: a caught-up stop says "not going on with S3".
 */
export const followedShows = ({
  finished,
  inProgress,
  prefs,
  watchlist,
}: Readonly<{
  finished: ReadonlyArray<WaitingForItem>;
  inProgress: ReadonlyArray<number>;
  prefs: ReadonlyMap<number, Pick<SeriesPrefs, 'paused'>>;
  watchlist: ReadonlyArray<number>;
}>): FollowedShow[] => {
  const seen = new Set<number>();
  const shows: FollowedShow[] = [];
  const add = (show: FollowedShow) => {
    if (!seen.has(show.seriesId) && !isStopped(prefs.get(show.seriesId))) {
      seen.add(show.seriesId);
      shows.push(show);
    }
  };
  for (const seriesId of inProgress) add({ from: 'in-progress', seriesId });
  for (const seriesId of watchlist) add({ from: 'watchlist', seriesId });
  for (const item of finished) {
    add({ from: 'finished', item, seriesId: item.seriesId });
  }
  return shows;
};

/** Where to watch a show in the viewer's country, as a ticket names it */
export const watchProviderOf = async (
  seriesId: number,
  country: string | undefined,
  label: string,
): Promise<ComingUpItem['provider']> => {
  const provider = country
    ? await orLeaveOut(label, () =>
        fetchTvSeriesWatchProvider(seriesId, country),
      )
    : null;
  return provider ? { logoImage: provider.logo, name: provider.name } : null;
};
