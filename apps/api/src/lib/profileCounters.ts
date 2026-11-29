import {
  WATCH_SOURCES,
  type WatchSource,
  type WatchSourceCounts,
} from '@tvseri.es/schemas';

import {
  addToCounter,
  getCounter,
  replaceCounter,
  setCounter,
} from '@/lib/db/cache';
import {
  getAllWatched,
  getWatchedBySeries,
  getWatchedCount,
} from '@/lib/db/watched';
import { countsInStats } from '@/lib/stats/regular';

/**
 * All-time profile counters in the Cache table, kept up to date with atomic
 * deltas by the watched stream subscriber (lambdas/watched.ts). When a counter
 * is missing, the API computes it once and seeds it: the episode count, its
 * minutes, and the count per source (Came from), one counter per source plus
 * one for episodes nothing names.
 *
 * All are permanent. A delta that races the seeding read, a retried stream
 * batch or a MODIFY that changed a runtime can make them drift; the nightly
 * job recomputes both from the read it already does and corrects them
 * (`healWatchedCounters`). A count item that still carries an `expiresAt`
 * expires once and is seeded permanent.
 */
// The runtime is a Number (atomic ADD) of regular episodes only: specials
// stay out of stats.
const watchedRuntimeCacheKey = (userId: string) =>
  `profile:${userId}:watched-runtime:v3`;
const watchedCountCacheKey = (userId: string) =>
  `profile:${userId}:watched-count`;

/** A source counter: one source's episodes, or (`none`) those nothing names */
type SourceBucket = WatchSource | 'none';
const SOURCE_BUCKETS: ReadonlyArray<SourceBucket> = [...WATCH_SOURCES, 'none'];
const bucketOf = (source: WatchSource | undefined): SourceBucket =>
  source ?? 'none';
const watchedSourceCacheKey = (userId: string, bucket: SourceBucket) =>
  `profile:${userId}:watched-source:${bucket}`;

/**
 * Every Cache key a user's profile counters live under: the current ones
 * and the runtime counter's earlier versions, which may still exist
 * (deleting the account clears them all).
 */
export const profileCounterCacheKeys = (userId: string) => [
  watchedCountCacheKey(userId),
  watchedRuntimeCacheKey(userId),
  ...SOURCE_BUCKETS.map((bucket) => watchedSourceCacheKey(userId, bucket)),
  `profile:${userId}:watched-runtime`,
  `profile:${userId}:watched-runtime:v2`,
];

/**
 * Applies per-user deltas to existing counters, one atomic update per user, in
 * parallel. A missing counter is left alone: the API computes it fresh on
 * the next request.
 */
const applyCounterDeltas = async (
  deltas: ReadonlyMap<string, number>,
  cacheKey: (userId: string) => string,
  label: string,
) => {
  await Promise.all(
    Array.from(deltas)
      .filter(([, delta]) => delta !== 0)
      .map(async ([userId, delta]) => {
        const applied = await addToCounter(cacheKey(userId), delta);
        if (applied) {
          console.log(`[CACHE] Added ${delta} to ${label} for ${userId}`);
        }
      }),
  );
};

/** Per user, per source (undefined: nothing names it), a change in episodes */
export type SourceDeltas = ReadonlyMap<
  string,
  ReadonlyMap<WatchSource | undefined, number>
>;

export const applyWatchedCounterDeltas = async ({
  countDeltas,
  runtimeDeltas,
  sourceDeltas,
}: Readonly<{
  countDeltas: ReadonlyMap<string, number>;
  runtimeDeltas: ReadonlyMap<string, number>;
  sourceDeltas: SourceDeltas;
}>) => {
  const bySource = SOURCE_BUCKETS.map((bucket) =>
    applyCounterDeltas(
      new Map(
        [...sourceDeltas].map(([userId, deltas]) => [
          userId,
          [...deltas]
            .filter(([source]) => bucketOf(source) === bucket)
            .reduce((sum, [, delta]) => sum + delta, 0),
        ]),
      ),
      (userId) => watchedSourceCacheKey(userId, bucket),
      `source ${bucket}`,
    ),
  );
  await Promise.all([
    applyCounterDeltas(runtimeDeltas, watchedRuntimeCacheKey, 'runtime'),
    applyCounterDeltas(countDeltas, watchedCountCacheKey, 'count'),
    ...bySource,
  ]);
};

/**
 * All-time watched regular episode count. Reads the counter, and falls back
 * to a full COUNT (seeding the permanent counter) when it's missing, or an
 * old daily one that expired.
 */
export const getAllTimeWatchedCount = async (userId: string) => {
  const key = watchedCountCacheKey(userId);
  const cached = await getCounter(key);

  if (cached !== undefined && cached >= 0) {
    return cached;
  }

  const count = await getWatchedCount({ userId });
  await setCounter(key, count, { ttl: null });

  return count;
};

/**
 * All-time watched runtime of regular episodes. Reads the permanent counter,
 * and recomputes it from every watched item when it's missing, negative, or
 * zero while the user has watched episodes.
 */
export const getAllTimeWatchedRuntime = async (userId: string) => {
  const key = watchedRuntimeCacheKey(userId);
  const cached = await getCounter(key);

  if (cached !== undefined && cached > 0) {
    return cached;
  }
  if (cached === 0 && (await getAllTimeWatchedCount(userId)) === 0) {
    return 0;
  }

  // Only the runtimes and seasons are needed (ProjectionExpression)
  const items = await getAllWatched({
    attributes: ['runtime', 'seasonNumber'],
    userId,
  });
  const runtime = items
    .filter(countsInStats)
    .reduce((sum, item) => sum + (item.runtime || 0), 0);
  await setCounter(key, runtime, { ttl: null });

  return runtime;
};

type SourceCounters = Readonly<Record<SourceBucket, number | undefined>>;

const readSourceCounters = async (userId: string): Promise<SourceCounters> =>
  Object.fromEntries(
    await Promise.all(
      SOURCE_BUCKETS.map(
        async (bucket) =>
          [
            bucket,
            await getCounter(watchedSourceCacheKey(userId, bucket)),
          ] as const,
      ),
    ),
  ) as SourceCounters;

/** The source counters as counts, when every one is there */
const toSourceCounts = (
  counters: SourceCounters,
): WatchSourceCounts | undefined => {
  const values = SOURCE_BUCKETS.map((bucket) => counters[bucket]);
  if (values.some((value) => value === undefined || value < 0)) {
    return undefined;
  }
  return {
    sources: Object.fromEntries(
      WATCH_SOURCES.map((source) => [source, counters[source]]),
    ) as Record<WatchSource, number>,
    unknown: counters.none ?? 0,
  };
};

/**
 * All-time watched regular episodes per source (Came from): the counters,
 * or, when any is missing (no one had them before sources, and the nightly
 * job only visits recent watchers), every one computed from one read of the
 * user's items and seeded.
 */
export const getAllTimeSourceCounts = async (
  userId: string,
): Promise<WatchSourceCounts> => {
  const stored = toSourceCounts(await readSourceCounters(userId));
  if (stored) {
    return stored;
  }
  const { sources } = (await getWatchedBySeries(userId)).totals;
  await Promise.all(
    SOURCE_BUCKETS.map((bucket) =>
      setCounter(
        watchedSourceCacheKey(userId, bucket),
        bucket === 'none' ? sources.unknown : sources.sources[bucket],
        { ttl: null },
      ),
    ),
  );
  return sources;
};

type Counters = Readonly<{
  count: number | undefined;
  runtime: number | undefined;
  sources: SourceCounters;
}>;

/** Every counter as stored (undefined: missing, or expired), for the heal */
export const readWatchedCounters = async (
  userId: string,
): Promise<Counters> => {
  const [count, runtime, sources] = await Promise.all([
    getCounter(watchedCountCacheKey(userId)),
    getCounter(watchedRuntimeCacheKey(userId)),
    readSourceCounters(userId),
  ]);
  return { count, runtime, sources };
};

/**
 * The nightly heal: `read` is what the counters held before the job read the
 * user's watched items, `actual` what those items add up to (regular
 * episodes). A counter that differs is replaced only if it still holds what
 * was read, so a mark's delta that landed meanwhile wins (the next night
 * looks again). A missing counter is left for the read path to seed. Each
 * correction is logged with its before and after.
 */
export const healWatchedCounters = async (
  userId: string,
  read: Counters,
  actual: Readonly<{
    count: number;
    runtime: number;
    sources: WatchSourceCounts;
  }>,
) => {
  const heal = async (
    label: string,
    key: string,
    before: number | undefined,
    after: number,
  ) => {
    if (before === undefined || before === after) {
      return;
    }
    const applied = await replaceCounter(key, before, after);
    console.log(
      applied
        ? `[COUNTER] ${userId} | ${label} ${before} -> ${after}`
        : `[COUNTER] ${userId} | ${label} ${before} -> ${after} skipped: a mark changed it meanwhile`,
    );
  };
  await Promise.all([
    heal('count', watchedCountCacheKey(userId), read.count, actual.count),
    heal(
      'runtime',
      watchedRuntimeCacheKey(userId),
      read.runtime,
      actual.runtime,
    ),
    ...SOURCE_BUCKETS.map((bucket) =>
      heal(
        `source ${bucket}`,
        watchedSourceCacheKey(userId, bucket),
        read.sources[bucket],
        bucket === 'none'
          ? actual.sources.unknown
          : actual.sources.sources[bucket],
      ),
    ),
  ]);
};
