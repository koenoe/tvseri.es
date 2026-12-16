import { CACHE_LIFE } from '@tvseri.es/constants';
import type { TmdbTvSeriesWatchProviders } from '@tvseri.es/schemas';

import { readThroughStale } from '@/lib/db/cache/readThroughStale';
import { refreshWaitMs } from '@/lib/deadline';
import { tmdbFetch } from '@/lib/tmdb/client';

const KEEP_SECONDS = 7 * 24 * 60 * 60;
/** How long a Lambda waits for the one loading the same series */
const PEER_WAIT_MS = 2500;
/**
 * The series page's details are read again when its CDN copy lapses, as
 * before they were shared: a stored copy only stands in for that read while
 * it is this young (a burst of the page's parallel reads)
 */
const DETAILS_MAX_AGE_SECONDS = 60;

const APPEND = ['external_ids', 'content_ratings', 'watch/providers'] as const;

/** Only the offers we show (flat-rate, free, ad-supported): a smaller copy */
const slimProviders = (
  providers: TmdbTvSeriesWatchProviders,
): TmdbTvSeriesWatchProviders => ({
  ...providers,
  results: Object.fromEntries(
    Object.entries(providers.results ?? {}).map(([region, offers]) => {
      const { ads, flatrate, free } = offers ?? {};
      return [region, { ads, flatrate, free }];
    }),
  ),
});

const fetchBundle = async (id: number) => {
  const series = await tmdbFetch(`/3/tv/${id}`, { append: [...APPEND] });
  if (!series) {
    return null;
  }
  const providers = series['watch/providers'];
  return {
    ...series,
    'watch/providers': providers ? slimProviders(providers) : undefined,
  };
};

export type SeriesBundle = NonNullable<Awaited<ReturnType<typeof fetchBundle>>>;

/**
 * A series' details with its IMDb id, every region's age ratings and every
 * region's where-to-watch: one TMDB call, stored per series (not per region)
 * for a day. The series page and the welcome card ask for four parts of it
 * at once, each on its own Lambda; on a miss one of them loads it and the
 * others wait for its copy, so a series never seen before costs one call.
 * - `fresh`: the details themselves, as young as an uncached read.
 * - `standIn`: a stored copy stands in after the read's refresh wait, and
 *   the refresh queues behind the instance's other calls (the mark routes,
 *   the profile's tickets: their where-to-watch must not hold them up).
 */
export const readSeriesBundle = (
  id: number,
  {
    fresh = false,
    standIn = false,
  }: Readonly<{ fresh?: boolean; standIn?: boolean }> = {},
): Promise<SeriesBundle | null> =>
  readThroughStale(
    `tmdb-series:v1:${id}`,
    CACHE_LIFE.short.sMaxAge,
    KEEP_SECONDS,
    () => fetchBundle(id),
    {
      ...(fresh && { maxAgeSeconds: DETAILS_MAX_AGE_SECONDS }),
      ...(standIn && { lowPriority: true, waitMs: refreshWaitMs }),
      waitForPeerMs: PEER_WAIT_MS,
    },
  );
