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

/**
 * Every part of `/tv/:id` the bundle keeps, in one order: one URL for
 * every read, so an instance's reads in flight share it (`tmdbFetch`)
 */
const APPEND = ['external_ids', 'content_ratings', 'watch/providers'] as const;

/** TMDB answers at most 20 appended sub-requests per call */
export const TMDB_APPEND_LIMIT = 20;

/** Seasons a first read can append beside the bundle's own parts */
export const SEASONS_BESIDE_BUNDLE = TMDB_APPEND_LIMIT - APPEND.length;

type SeasonPart = `season/${number}`;

const seasonPart = (number: number): SeasonPart => `season/${number}`;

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

const fetchSeries = (id: number, seasons: ReadonlyArray<number> = []) =>
  tmdbFetch(`/3/tv/${id}`, {
    append: [...APPEND, ...seasons.map(seasonPart)],
  });

type Fetched = NonNullable<Awaited<ReturnType<typeof fetchSeries>>>;

/** The stored copy: no appended season (MBs, and a stored item caps at 400 KB) */
const toBundle = (series: Fetched) => {
  const providers = series['watch/providers'];
  const bundle = Object.fromEntries(
    Object.entries(series).filter(([name]) => !name.startsWith('season/')),
  ) as Omit<Fetched, SeasonPart>;
  return {
    ...bundle,
    'watch/providers': providers ? slimProviders(providers) : undefined,
  };
};

export type SeriesBundle = ReturnType<typeof toBundle>;

/** The appended seasons of a read that loaded them, by `season/<n>` */
type AppendedSeasons = Readonly<Partial<Pick<Fetched, SeasonPart>>>;

type ReadOptions = Readonly<{
  fresh?: boolean;
  /** A failed refresh throws: no older copy stands in (the series facts) */
  noStandIn?: boolean;
  /**
   * Loads at once when another Lambda is loading the copy: for a read whose
   * own call carries more than the copy, so waiting would save no call
   */
  ownCall?: boolean;
  standIn?: boolean;
}>;

const readBundle = (
  id: number,
  {
    fresh = false,
    noStandIn = false,
    ownCall = false,
    standIn = false,
  }: ReadOptions,
  load: () => Promise<SeriesBundle | null>,
): Promise<SeriesBundle | null> =>
  readThroughStale(
    `tmdb-series:v1:${id}`,
    CACHE_LIFE.short.sMaxAge,
    KEEP_SECONDS,
    load,
    {
      ...(fresh && { maxAgeSeconds: DETAILS_MAX_AGE_SECONDS }),
      ...(noStandIn && { staleIfError: false }),
      ...(standIn && { lowPriority: true, waitMs: refreshWaitMs }),
      ...(!ownCall && { waitForPeerMs: PEER_WAIT_MS }),
    },
  );

/**
 * A series' details with its IMDb id, every region's age ratings and every
 * region's where-to-watch: TMDB's one `/tv/:id` read, stored per series (not
 * per region) for a day. The page, the welcome card and the series facts
 * read it, each on its own Lambda; on a miss one of them loads it and the
 * others wait for its copy, so a series never seen before costs one call.
 * - `fresh`: the details themselves, as young as an uncached read (the page
 *   on a CDN miss, the facts when they refresh).
 * - `standIn`: a stored copy stands in after the read's refresh wait, and
 *   the refresh queues behind the instance's other calls (the mark routes,
 *   the profile's tickets: their where-to-watch must not hold them up).
 */
export const readSeriesBundle = (
  id: number,
  options: ReadOptions = {},
): Promise<SeriesBundle | null> =>
  readBundle(id, options, async () => {
    const series = await fetchSeries(id);
    return series ? toBundle(series) : null;
  });

/**
 * How the series facts read the bundle: as young as the page's details,
 * and a failed read fails (the facts keep what they had rather than store
 * an old copy as read now)
 */
export const FACTS_READ = { fresh: true, noStandIn: true } as const;

/**
 * As `readSeriesBundle` (`FACTS_READ`), for a first read of a series' runtimes:
 * when this read is the one that calls TMDB, `seasons` (at most
 * `SEASONS_BESIDE_BUNDLE`) ride along in the same call and come back as
 * `appended`. Absent when a stored or a peer's copy answered, or TMDB refused
 * the seasons: the caller reads them on their own.
 */
export const readSeriesWithSeasons = async (
  id: number,
  seasons: ReadonlyArray<number>,
): Promise<
  Readonly<{ appended?: AppendedSeasons; series: SeriesBundle }> | undefined
> => {
  let appended: AppendedSeasons | undefined;
  // A peer's copy lacks the seasons: waiting for it would still leave
  // their own call to make
  const series = await readBundle(
    id,
    { ...FACTS_READ, ownCall: true },
    async () => {
      // Should TMDB ever refuse a call for a season the show lacks, the plain
      // read still tells an unknown show from a known one
      const withSeasons = await fetchSeries(id, seasons);
      if (withSeasons) {
        appended = withSeasons;
      }
      const found = withSeasons ?? (await fetchSeries(id));
      return found ? toBundle(found) : null;
    },
  );
  return series ? { appended, series } : undefined;
};
