import 'server-only';

import type { Season, TvSeries } from '@tvseri.es/schemas';

import { ApiError } from '@/lib/api/client';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';

import {
  failedFillsOf,
  fillKeys,
  loadSeason,
  loadSeries,
  readSeason,
  readSeries,
} from './loaders';

/**
 * A cached read for a write: the cached entry, null on 404. One API read at
 * most:
 *
 * - a cached outage (an earlier fill failed; kept for the `unavailable`
 *   life, 30 s) is not trusted for a write: it is read once without the
 *   cache, and only a failure of that read fails the write (its `ApiError`,
 *   like any other API failure);
 * - when the entry was empty and the fill this call ran failed, the write
 *   fails at once (503) instead of asking again: in a throttle or a timeout
 *   a second read only doubles the wait and the load.
 */
async function forWrite<T>(
  fillKey: string,
  cached: () => Promise<T | Unavailable>,
  uncached: () => Promise<T>,
  code: string,
): Promise<T> {
  const failedBefore = failedFillsOf(fillKey);
  const entry = await cached();
  if (!isUnavailable(entry)) {
    return entry;
  }
  if (failedFillsOf(fillKey) !== failedBefore) {
    throw new ApiError(503, code);
  }
  return uncached();
}

/** The show for a write (marking, Mark next, the seed route, import) */
export const loadSeriesForWrite = (id: number): Promise<TvSeries | null> =>
  forWrite(
    fillKeys.series(id),
    () => loadSeries(id),
    () => readSeries(id),
    'SeriesUnavailable',
  );

/**
 * A season for a write (marking episodes, import, review) and for a read
 * that answers an outage itself (the season route, Up next's pick): the
 * entry the show page trims (`loadSeason`)
 */
export const loadSeasonForWrite = (
  id: number,
  seasonNumber: number,
): Promise<Season | null> =>
  forWrite(
    fillKeys.season(id, seasonNumber),
    () => loadSeason(id, seasonNumber),
    () => readSeason(id, seasonNumber),
    'SeasonUnavailable',
  );
