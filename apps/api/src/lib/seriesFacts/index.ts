import type {
  SeriesFacts,
  SeriesRuntimes,
  TmdbTvSeries,
} from '@tvseri.es/schemas';
import {
  countedSeasonsAt,
  createLimiter,
  episodeNumbersOf,
  minutesFor,
  toSlug,
} from '@tvseri.es/utils';
import { getCacheEntries, setCacheItems } from '@/lib/db/cache';
import { loadMissingAndStale } from '@/lib/db/cache/loadMissingAndStale';
import { claim } from '@/lib/db/cache/singleFlight';
import { hasTimeForAnother } from '@/lib/deadline';
import {
  fetchSeriesWithRuntimes,
  readStoredRuntimes,
  type StoredRuntimes,
} from '@/lib/seriesRuntimes';
import type { SeasonTimings } from '@/lib/tmdb/seasons';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { findUpstreamUnavailable } from '@/lib/upstream/errors';
import { logLoadFailure, logWarn } from '@/utils/logWarn';
import { regularSeasonsOf, toEpisode } from './seasons';

const HOUR_MS = 60 * 60 * 1000;

/** The shared routes' rule: facts older than a day are fetched again */
const TTL_SECONDS = 24 * 60 * 60;

/**
 * DynamoDB TTL: the personal routes serve facts up to this age, refreshing a
 * few at a time.
 */
const HARD_LIFE_SECONDS = 7 * 24 * 60 * 60;

/**
 * A personal read refreshes facts past their soft life: a day plus up to 6
 * hours, fixed per show, so the shows a view stored together don't all go
 * stale in the same minute.
 */
const SOFT_JITTER_MS = 6 * HOUR_MS;
const softLifeOf = (id: number) =>
  TTL_SECONDS * 1000 + ((Math.imul(id, 2654435761) >>> 0) % SOFT_JITTER_MS);

/** Stale facts one personal read refreshes, oldest first */
const MAX_REFRESHES = 20;
/** Missing facts one personal read fetches; the rest come on later views */
const MAX_MISSING = 100;

const cacheKey = (id: number) => `series-facts:v1:${id}`;

/** Cached facts carry when they were read: DynamoDB TTL deletes lag hours */
type CachedFacts = SeriesFacts & Readonly<{ fetchedAt: number }>;

const average = (values: ReadonlyArray<number>) =>
  values.length > 0
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : null;

/**
 * The series' length by the rule every "time left" uses (`minutesFor`): each
 * episode's own runtime, else its season's mean, else the series' average.
 * Never one runtime times the count: a show's last episode is often a long
 * finale (The Wire's 93 minutes made its 60 hours 94). Null for a show
 * with no episodes yet: it has no length, not one of 0.
 */
const totalOf = (
  seasons: SeriesFacts['seasons'],
  runtimes: SeriesRuntimes,
  seriesAverage: number | null,
) =>
  seasons.length === 0
    ? null
    : minutesFor(
        seasons.flatMap((season) =>
          episodeNumbersOf(season, season.episodeCount).map((episode) => ({
            episode,
            season: season.seasonNumber,
          })),
        ),
        runtimes,
        seriesAverage,
      );

const toSeriesFacts = (
  series: TmdbTvSeries,
  { runtimes, listings }: SeasonTimings,
): SeriesFacts => {
  const lastEpisodeToAir = toEpisode(series.last_episode_to_air);
  const nextEpisodeToAir = toEpisode(series.next_episode_to_air);
  const seasons = regularSeasonsOf(series, listings);
  const status = series.status ?? 'Ended';
  // A season still to start stays listed but adds no episodes or minutes
  const counted = countedSeasonsAt(
    { lastEpisodeToAir, nextEpisodeToAir, seasons, status },
    Date.now(),
  );
  const numberOfEpisodes = counted.reduce(
    (sum, season) => sum + season.episodeCount,
    0,
  );
  // The episodes' own runtimes first: TMDB's typical runtime is often
  // missing, and the last episode alone may be a long finale
  const episodeRuntime =
    average(
      Object.values(runtimes)
        .flat()
        .filter((runtime) => runtime > 0),
    ) ??
    average((series.episode_run_time ?? []).filter((runtime) => runtime > 0)) ??
    (lastEpisodeToAir?.runtime || null);

  return {
    backdropPath: series.backdrop_path ?? null,
    episodeRuntime,
    firstAirDate: series.first_air_date ?? '',
    genreIds: (series.genres ?? []).map((genre) => genre.id),
    id: series.id,
    imdbId: series.external_ids?.imdb_id || null,
    lastAirDate: series.last_air_date ?? '',
    lastEpisodeToAir,
    networks: (series.networks ?? []).map((network) => ({
      id: network.id,
      name: network.name ?? '',
    })),
    nextEpisodeToAir,
    numberOfEpisodes,
    originalLanguage: series.original_language ?? '',
    originCountries: series.origin_country ?? [],
    popularity: series.popularity ?? 0,
    posterPath: series.poster_path ?? null,
    seasons,
    slug: toSlug(series.name ?? '', series.languages?.[0]),
    status,
    title: series.name ?? '',
    totalRuntime: totalOf(counted, runtimes, episodeRuntime),
    type: series.type ?? null,
    voteAverage: series.vote_average ?? 0,
    voteCount: series.vote_count ?? 0,
  };
};

/** Facts by id, and the ids TMDB failed to answer (a timeout, a 5xx...) */
type SeriesFactsReport = Readonly<{
  facts: ReadonlyMap<number, SeriesFacts>;
  failed: ReadonlySet<number>;
}>;

const withoutFetchedAt = ({ fetchedAt: _, ...rest }: CachedFacts) => rest;

const readCached = async (ids: ReadonlyArray<number>) =>
  getCacheEntries<CachedFacts>(ids.map(cacheKey)).catch((error: unknown) => {
    logWarn('Series facts cache get failed, continuing without cache', error);
    return new Map<string, Readonly<{ value: CachedFacts | null }>>();
  });

/**
 * The details and every episode's runtime (`fetchSeriesWithRuntimes`: one
 * call for a show whose runtimes are stored, they're shared with every
 * "time left"). Undefined for a show TMDB doesn't know; a failed read
 * throws, and the stored facts stay.
 */
const fetchFacts = async (
  id: number,
  runtimes: StoredRuntimes,
  nightly = false,
) => {
  const found = await fetchSeriesWithRuntimes(id, runtimes, nightly);
  return found ? toSeriesFacts(found.series, found.timings) : undefined;
};

const store = async (found: ReadonlyArray<SeriesFacts>, now: number) => {
  if (found.length === 0) {
    return;
  }
  await setCacheItems(
    found.map(
      (entry) =>
        [
          cacheKey(entry.id),
          { ...entry, fetchedAt: now } satisfies CachedFacts,
        ] as const,
    ),
    { ttl: HARD_LIFE_SECONDS },
  ).catch((error: unknown) =>
    logWarn('Series facts cache set failed, continuing without cache', error),
  );
};

/**
 * For the shared CDN-cached routes (duration, summaries). Cached per show,
 * shared by every user, fetched again after a day (one TMDB details call each,
 * bounded concurrency). A show TMDB doesn't know is absent from `facts`; one
 * TMDB fails on is listed in `failed` instead (older facts still stored are
 * served), not failing the rest: a caller whose answer is cached must not cache
 * it with a show missing.
 */
export const getSeriesFactsReport = async (
  ids: ReadonlyArray<number>,
): Promise<SeriesFactsReport> => {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) {
    return { facts: new Map(), failed: new Set() };
  }

  const now = Date.now();
  const cached = await readCached(uniqueIds);

  const facts = new Map<number, SeriesFacts>();
  const missing: number[] = [];
  for (const id of uniqueIds) {
    const hit = cached.get(cacheKey(id))?.value;
    if (hit && now - hit.fetchedAt < TTL_SECONDS * 1000) {
      facts.set(id, withoutFetchedAt(hit));
    } else {
      missing.push(id);
    }
  }

  const failed = new Set<number>();
  const runtimes = await readStoredRuntimes(missing);
  const limit = createLimiter(TMDB_CONCURRENCY);
  const fetched = await Promise.all(
    missing.map((id) =>
      limit(async () => {
        try {
          return await fetchFacts(id, runtimes);
        } catch (error) {
          // Stale if error: older facts still stored beat a missing show;
          // they aren't stored again
          const stale = cached.get(cacheKey(id))?.value;
          if (stale) {
            logWarn(
              `Series facts fetch failed for ${id}, serving stale`,
              error,
            );
            facts.set(id, withoutFetchedAt(stale));
            return undefined;
          }
          logWarn(`Series facts fetch failed for ${id}`, error);
          failed.add(id);
          return undefined;
        }
      }),
    ),
  );

  const found = fetched.filter((entry) => entry !== undefined);
  for (const entry of found) {
    facts.set(entry.id, entry);
  }
  await store(found, now);

  return { facts, failed };
};

/** How long a refresh is left to the instance that claimed it */
const REFRESH_CLAIM_SECONDS = 60;

/**
 * The stale shows this read refreshes: those no other Lambda is refreshing
 * (single-flight: one conditional write per stale show, singleFlight.ts).
 * Without a claim the stored facts are served, as they are anyway while
 * stale. A failed claim (DynamoDB) refreshes anyway.
 */
const claimRefreshes = async (ids: ReadonlyArray<number>) => {
  const claimed = await Promise.all(
    ids.map((id) =>
      claim(`series-facts-refresh:v1:${id}`, REFRESH_CLAIM_SECONDS).catch(
        () => true,
      ),
    ),
  );
  return ids.filter((_, index) => claimed[index]);
};

/**
 * The facts of many shows for the personal routes (profile overview,
 * Library, Home rows, Coming up, ledger, Circle, match): what they have,
 * a show without facts is absent. Bounded per read so one view never
 * becomes hundreds of TMDB calls:
 *
 * - facts stored less than 7 days ago are served; past their soft life (a
 *   day plus a per-show jitter of up to 6 hours) they are still served, and
 *   the 20 oldest are refreshed, waited for only what is left of the
 *   request's refresh wait (`refreshWaitMs`); a
 *   refresh that fails keeps the stored entry and its life;
 * - only missing facts block on TMDB: at most 100 a read;
 * - no fetch starts once the request is nearly out of time.
 */
export const getSeriesFacts = async (
  ids: ReadonlyArray<number>,
): Promise<ReadonlyMap<number, SeriesFacts>> => {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) {
    return new Map();
  }

  const now = Date.now();
  const cached = await readCached(uniqueIds);

  const facts = new Map<number, SeriesFacts>();
  const missing: number[] = [];
  const stale: CachedFacts[] = [];
  for (const id of uniqueIds) {
    const hit = cached.get(cacheKey(id))?.value;
    const age = hit ? now - hit.fetchedAt : Number.POSITIVE_INFINITY;
    if (!hit || age >= HARD_LIFE_SECONDS * 1000) {
      missing.push(id);
      continue;
    }
    facts.set(id, withoutFetchedAt(hit));
    if (age >= softLifeOf(id)) {
      stale.push(hit);
    }
  }
  const oldest = stale
    .sort((a, b) => a.fetchedAt - b.fetchedAt)
    .slice(0, MAX_REFRESHES)
    .map((hit) => hit.id);
  const toFetch = missing.slice(0, MAX_MISSING);
  const [refresh, runtimes] = await Promise.all([
    claimRefreshes(oldest),
    readStoredRuntimes([...toFetch, ...oldest]),
  ]);

  // A refresh that never ends costs nothing: its claim lapses and a later
  // read refreshes
  const loaded = await loadMissingAndStale({
    load: async (id: number) => {
      if (!hasTimeForAnother()) {
        return undefined;
      }
      try {
        return await fetchFacts(id, runtimes);
      } catch (error) {
        // A missing show stays absent; a stale one keeps its entry
        logLoadFailure(`Series facts fetch failed for ${id}`, error);
        return undefined;
      }
    },
    missing: toFetch,
    stale: refresh,
    store: (found) => store(found, now),
  });
  for (const entry of loaded) {
    facts.set(entry.id, entry);
  }

  return facts;
};

/**
 * The nightly job reads facts older than this again: read at night they stay
 * inside their soft life all day, and a series two members follow is read once
 */
const NIGHTLY_MAX_AGE_MS = 12 * HOUR_MS;

/**
 * Reads the facts of some shows again ahead of the day's views, the oldest
 * first, starting none after `until` (epoch ms). A view's own refresh often
 * never ends (Lambda freezes once it has answered), which left facts up to 7
 * days old. Never throws: a show that fails keeps its entry, and once TMDB
 * can't be asked the rest wait for a later night.
 */
export const refreshSeriesFacts = async (
  ids: ReadonlyArray<number>,
  until: number,
): Promise<ReadonlyMap<number, SeriesFacts>> => {
  const uniqueIds = [...new Set(ids)];
  const cached = await readCached(uniqueIds);
  const fresh = new Map<number, SeriesFacts>();
  const readAt = (id: number) =>
    cached.get(cacheKey(id))?.value?.fetchedAt ?? 0;
  const now = Date.now();
  const old: number[] = [];
  for (const id of uniqueIds) {
    const hit = cached.get(cacheKey(id))?.value;
    if (hit && now - hit.fetchedAt < NIGHTLY_MAX_AGE_MS) {
      fresh.set(id, withoutFetchedAt(hit));
    } else {
      old.push(id);
    }
  }
  if (old.length === 0) {
    return fresh;
  }
  old.sort((a, b) => readAt(a) - readAt(b));

  const runtimes = await readStoredRuntimes(old);
  const limit = createLimiter(TMDB_CONCURRENCY);
  let refused = false;
  await Promise.all(
    old.map((id) =>
      limit(async () => {
        if (refused || Date.now() >= until) {
          return;
        }
        // Another member's check may be reading it right now
        const [mine] = await claimRefreshes([id]);
        if (mine === undefined) {
          return;
        }
        try {
          const found = await fetchFacts(id, runtimes, true);
          await store(found ? [found] : [], Date.now());
          if (found) {
            fresh.set(id, found);
          }
        } catch (error) {
          refused ||= findUpstreamUnavailable(error) !== undefined;
          logWarn(`Series facts fetch failed for ${id}`, error);
        }
      }),
    ),
  );
  return fresh;
};

/**
 * The stored facts of some shows, however old within their 7-day life,
 * without asking TMDB: for a write that must not wait on it (placing a show
 * in the mark request; the stream places it again from TMDB seconds later).
 */
export const peekSeriesFacts = async (
  ids: ReadonlyArray<number>,
): Promise<ReadonlyMap<number, SeriesFacts>> => {
  const now = Date.now();
  const cached = await readCached([...new Set(ids)]);
  const facts = new Map<number, SeriesFacts>();
  for (const [, entry] of cached) {
    const hit = entry.value;
    if (hit && now - hit.fetchedAt < HARD_LIFE_SECONDS * 1000) {
      facts.set(hit.id, withoutFetchedAt(hit));
    }
  }
  return facts;
};
