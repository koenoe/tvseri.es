import type { SeriesFacts, SeriesRuntimes } from '@tvseri.es/schemas';

import { getCacheEntries, setCacheItems } from '@/lib/db/cache';
import { loadMissingAndStale } from '@/lib/db/cache/loadMissingAndStale';
import { regularSeasonsOf } from '@/lib/seriesFacts/seasons';
import {
  fetchTvSeriesRuntimes,
  fetchTvSeriesWithFirstSeasons,
} from '@/lib/tmdb/seasons';
import { FACTS_READ, readSeriesBundle } from '@/lib/tmdb/seriesBundle';
import { logLoadFailure, logWarn } from '@/utils/logWarn';

/**
 * A show's episode runtimes (every regular season, index = episode − 1, 0
 * where TMDB has none): the one source every length and "time left" sums,
 * the series facts' total, the show page's (`GET /series/:id/runtimes`) and
 * the overview's (Home's In progress, the profile, the Library). Kept in the
 * Cache table and shared by every user.
 *
 * A season's runtimes rarely change once it has aired, and a season is MBs
 * from TMDB (every episode's crew and guest stars come along), so a show is
 * read whole once and after that only what can still change: a season it
 * hasn't stored, and the latest one while it has episodes TMDB has no
 * runtime for yet, at most every 6 hours. A show is read whole again 30
 * days after its last whole read (the entry lapses then, however often it
 * was refreshed since): what an older season missed then is caught there.
 * That outlives the facts' week, so a facts refresh finds them.
 */
const FRESH_MS = 6 * 60 * 60 * 1000;
const HARD_LIFE_SECONDS = 30 * 24 * 60 * 60;
/** A show TMDB doesn't know: asked again within the hour */
const UNKNOWN_TTL_SECONDS = 60 * 60;

const cacheKey = (id: number) => `series-runtimes:v2:${id}`;

type Stored = Readonly<{
  /** The last read of anything, whole or the seasons that can still change */
  fetchedAt: number;
  /** The last whole read: the entry lapses 30 days after it */
  readAt: number;
  runtimes: SeriesRuntimes;
}>;

type Entry = Readonly<{ expired: boolean; value: Stored | null }>;

/** A stored show, unless past its 30 days (DynamoDB sweeps up to 48 h late) */
const liveValue = (entry: Entry | undefined) =>
  entry && !entry.expired ? (entry.value ?? undefined) : undefined;

type SeasonCount = Pick<
  SeriesFacts['seasons'][number],
  'episodeCount' | 'firstEpisodeNumber' | 'seasonNumber'
>;

type Request = Readonly<{
  id: number;
  /** The show's regular seasons when known (saves TMDB's details call) */
  seasons?: ReadonlyArray<SeasonCount>;
}>;

/** What a cache read holds of some shows: pass it back in, don't read it */
export type StoredRuntimes = ReadonlyMap<string, Entry>;

/**
 * For a caller that then asks for them one show at a time
 * (`fetchSeriesWithRuntimes`). Best-effort: a failed read is a miss.
 */
export const readStoredRuntimes = (
  ids: ReadonlyArray<number>,
): Promise<StoredRuntimes> =>
  ids.length === 0
    ? Promise.resolve(new Map())
    : getCacheEntries<Stored>(ids.map(cacheKey)).catch((error: unknown) => {
        logWarn('Series runtimes cache get failed, continuing without', error);
        return new Map();
      });

type Read = Readonly<{ readAt: number; runtimes: SeriesRuntimes }>;

const writeCache = (
  entries: ReadonlyArray<readonly [id: number, Read | null]>,
) => {
  const now = Date.now();
  const writes = entries.map(([id, read]) =>
    read
      ? setCacheItems([[cacheKey(id), { ...read, fetchedAt: now }]], {
          ttl: Math.max(
            1,
            HARD_LIFE_SECONDS - Math.floor((now - read.readAt) / 1000),
          ),
        })
      : setCacheItems([[cacheKey(id), null]], { ttl: UNKNOWN_TTL_SECONDS }),
  );
  return Promise.all(writes).catch((error: unknown) =>
    logWarn('Series runtimes cache set failed, continuing without', error),
  );
};

/** The series' seasons from its shared bundle, as young as the page's details */
const seasonsFromTmdb = async (id: number) => {
  const series = await readSeriesBundle(id, FACTS_READ);
  return series ? regularSeasonsOf(series) : undefined;
};

/** Whether the latest season can still change: episodes missing or untimed */
const isUnsettled = (season: SeasonCount, stored: ReadonlyArray<number>) => {
  const first = season.firstEpisodeNumber ?? 1;
  return (
    stored.length < first + season.episodeCount - 1 ||
    stored.slice(first - 1).includes(0)
  );
};

/** The seasons to read: all of a new show, else what can still change */
const toRead = (
  seasons: ReadonlyArray<SeasonCount>,
  stored: SeriesRuntimes | undefined,
) => {
  if (!stored) {
    return seasons;
  }
  const latest = Math.max(...seasons.map((season) => season.seasonNumber));
  return seasons.filter((season) => {
    const runtimes = stored[season.seasonNumber];
    return (
      !runtimes ||
      (season.seasonNumber === latest && isUnsettled(season, runtimes))
    );
  });
};

/**
 * One show's runtimes from TMDB on top of what is stored: the stored seasons
 * that can't change kept, the rest read (none at all for a settled show).
 * Undefined for a show TMDB doesn't know; a failed call throws.
 */
/**
 * A show with no runtimes stored, read whole: seasons 1…17 ride along with
 * the series' own read when this read makes it (`fetchTvSeriesWithFirstSeasons`),
 * the rest in one call per 20. Undefined for a show TMDB doesn't know.
 */
const readWhole = async (id: number) => {
  const first = await fetchTvSeriesWithFirstSeasons(id);
  if (!first) {
    return undefined;
  }
  const seasons = regularSeasonsOf(first.series);
  const rest = seasons
    .map((season) => season.seasonNumber)
    .filter((number) => !first.appended.includes(number));
  const more = rest.length > 0 ? await fetchTvSeriesRuntimes(id, rest) : {};
  if (!more) {
    return undefined;
  }
  const runtimes: SeriesRuntimes = Object.fromEntries(
    seasons.map(({ seasonNumber }) => [
      seasonNumber,
      first.runtimes[seasonNumber] ?? more[seasonNumber] ?? [],
    ]),
  );
  return { runtimes, series: first.series };
};

const load = async (
  request: Request,
  stored: SeriesRuntimes | undefined,
): Promise<SeriesRuntimes | undefined> => {
  if (!request.seasons && !stored) {
    return (await readWhole(request.id))?.runtimes;
  }
  const seasons = request.seasons ?? (await seasonsFromTmdb(request.id));
  if (!seasons) {
    return undefined;
  }
  const reading = toRead(seasons, stored);
  const read =
    reading.length > 0
      ? await fetchTvSeriesRuntimes(
          request.id,
          reading.map((season) => season.seasonNumber),
        )
      : {};
  if (!read) {
    return undefined;
  }
  return Object.fromEntries(
    seasons.map(({ seasonNumber }) => [
      seasonNumber,
      read[seasonNumber] ?? stored?.[seasonNumber] ?? [],
    ]),
  );
};

const lacksSeason = (request: Request, stored: SeriesRuntimes) =>
  (request.seasons ?? []).some((season) => !stored[season.seasonNumber]);

/**
 * TMDB is asked as `getSeriesRuntimes` says. `failed`: the shows that had to be
 * read before answering and couldn't (in `found` anyway when something is
 * stored).
 */
const resolve = async (
  requests: ReadonlyArray<Request>,
  cached: StoredRuntimes,
) => {
  const now = Date.now();
  const liveOf = (id: number) => liveValue(cached.get(cacheKey(id)));

  const found = new Map<number, SeriesRuntimes>();
  const missing: Request[] = [];
  const stale: Request[] = [];
  for (const request of requests) {
    const hit = cached.get(cacheKey(request.id));
    if (hit && !hit.value && !hit.expired) {
      // TMDB doesn't know the show (kept an hour)
      continue;
    }
    const stored = liveOf(request.id);
    if (!stored || lacksSeason(request, stored.runtimes)) {
      missing.push(request);
      continue;
    }
    found.set(request.id, stored.runtimes);
    if (now - stored.fetchedAt >= FRESH_MS) {
      stale.push(request);
    }
  }

  const failed = new Set<number>();
  const loaded = await loadMissingAndStale({
    load: async (request: Request) => {
      try {
        const base = liveOf(request.id);
        const runtimes = await load(request, base?.runtimes);
        // A read on top of what is stored keeps its last whole read's time
        const read = runtimes && {
          readAt: base?.readAt ?? Date.now(),
          runtimes,
        };
        return [request.id, read ?? null] as const;
      } catch (error) {
        logLoadFailure(`Series runtimes fetch failed for ${request.id}`, error);
        failed.add(request.id);
        return undefined;
      }
    },
    missing,
    stale,
    store: writeCache,
  });
  for (const [id, read] of loaded) {
    if (read) {
      found.set(id, read.runtimes);
    }
  }
  // A failed read serves what is stored, lapsed or a season short
  for (const request of missing) {
    const stored = cached.get(cacheKey(request.id))?.value;
    if (stored && failed.has(request.id)) {
      found.set(request.id, stored.runtimes);
    }
  }
  return { failed, found };
};

/**
 * Runtimes of many shows by id, from the cache, the rest from TMDB (bounded
 * concurrency). A show the cache lacks, or whose stored runtimes lack a
 * season the request names, is read before answering; one stored more than
 * 6 hours ago is served and refreshed, waited for only what is left of the
 * request's refresh wait (`refreshWaitMs`). Best-effort: a show TMDB fails
 * to answer, or doesn't know, is absent unless something is stored.
 */
export const getSeriesRuntimes = async (
  requests: ReadonlyArray<Request>,
): Promise<ReadonlyMap<number, SeriesRuntimes>> => {
  const unique = [
    ...new Map(requests.map((request) => [request.id, request])).values(),
  ];
  if (unique.length === 0) {
    return new Map();
  }
  const cached = await readStoredRuntimes(unique.map(({ id }) => id));
  return (await resolve(unique, cached)).found;
};

/**
 * One show's runtimes (the show page's route), undefined for a show TMDB
 * doesn't know. Unlike the batch read, a TMDB failure throws (the route
 * answers 5xx, nothing cached) unless stored runtimes can stand in.
 */
export const getSeriesRuntimesOf = async (
  id: number,
): Promise<SeriesRuntimes | undefined> => {
  const hit = (await readStoredRuntimes([id])).get(cacheKey(id));
  const live = liveValue(hit);
  if (live && Date.now() - live.fetchedAt < FRESH_MS) {
    return live.runtimes;
  }
  if (hit && !hit.value && !hit.expired) {
    return undefined;
  }

  let runtimes: SeriesRuntimes | undefined;
  try {
    runtimes = await load({ id }, live?.runtimes);
  } catch (error) {
    const stored = hit?.value;
    if (stored) {
      logWarn(`Serving stored series runtimes for ${id}`, error);
      return stored.runtimes;
    }
    throw error;
  }

  await writeCache([
    [id, runtimes ? { readAt: live?.readAt ?? Date.now(), runtimes } : null],
  ]);
  return runtimes;
};

/**
 * A show's details and its runtimes, for the series facts. The details are
 * the series' shared bundle (`readSeriesBundle`, fresh: the page's one TMDB
 * read). A show with runtimes stored takes them (a season they lack read
 * first, the latest refreshed behind it as above). A show without has
 * seasons 1…17 appended blind to the bundle's call when it makes one (one
 * more call per 20 seasons past them), and stores what it read. TMDB's
 * answer is kept as it is: a season it leaves out has no runtimes (timed at
 * the series' average). A call that fails throws and stores nothing, so the
 * facts keep what they had rather than a length guessed from one episode.
 * Undefined for a show TMDB doesn't know.
 */
export const fetchSeriesWithRuntimes = async (
  id: number,
  /** `readStoredRuntimes` of the shows being fetched */
  cached: StoredRuntimes,
) => {
  if (liveValue(cached.get(cacheKey(id)))) {
    const series = await readSeriesBundle(id, FACTS_READ);
    if (!series) {
      return undefined;
    }
    const seasons = regularSeasonsOf(series);
    const { failed, found } = await resolve([{ id, seasons }], cached);
    const runtimes = found.get(id);
    if (!runtimes || failed.has(id)) {
      throw new Error(`Series runtimes unavailable for ${id}`);
    }
    return { runtimes, series };
  }

  const whole = await readWhole(id);
  if (whole) {
    await writeCache([[id, { readAt: Date.now(), runtimes: whole.runtimes }]]);
  }
  return whole;
};
