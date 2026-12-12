import 'server-only';

import type { TvSeries } from '@tvseri.es/schemas';

import { isUnavailable } from '@/lib/cache/unavailable';
import { loadTopRatedShows } from '@/lib/series/topRated';
import { loadTrendingShows } from '@/lib/series/trending';

/**
 * Popular this week, which a new owner's blocks borrow from (Up next's
 * picks and Pick one).
 * Null when the API fails (`Unavailable`; any other error is a bug and
 * throws): the blocks then leave it out until the API answers.
 */
export async function loadTrending(): Promise<ReadonlyArray<TvSeries> | null> {
  const shows = await loadTrendingShows();
  return isUnavailable(shows) ? null : shows;
}

/**
 * All-time favourites, which Get started's "Already seen" and day-zero
 * Library's "Seen any of these?" draw from: 24 well-known series that don't
 * get exhausted by Up next and Pick one borrowing from `trending` (12).
 */
export async function loadTopRated(): Promise<ReadonlyArray<TvSeries> | null> {
  const shows = await loadTopRatedShows();
  return isUnavailable(shows) ? null : shows;
}
