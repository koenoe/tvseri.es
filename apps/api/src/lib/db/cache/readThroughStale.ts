import { sleep } from '@tvseri.es/utils';

import { atLowPriority } from '@/lib/upstream/budget';
import { dedupe, isInFlight } from '@/utils/dedupe';
import { logLoadFailure, logWarn } from '@/utils/logWarn';
import { within } from '@/utils/within';

import { getCacheEntries, getCacheEntry, setCacheItem } from './index';
import { claim, claimKey, release } from './singleFlight';

/**
 * Fresh for `freshSeconds`; past that it is fetched again, and if that fails
 * (TMDB down, a breaker open) the stored copy is served however old, while it
 * is kept (`keepSeconds`, the DynamoDB TTL). Unlike readThrough's
 * stale-if-error, which only finds what the TTL sweep hasn't deleted yet, a
 * copy here outlives its freshness by design.
 * A `null` load (unknown id) is stored too, so it isn't asked again while
 * fresh. `freshSeconds` may be a function of the value: `false` returns it
 * without storing it (an answer that is not a fact, like a hit quota).
 */

export type Stored<T> = Readonly<{
  freshUntil: number;
  /** When it was stored (epoch ms); absent on copies stored before it was */
  storedAt?: number;
  value: T;
}>;

/**
 * The stored copy with its freshness, however old: undefined when none or
 * when the read fails (the cache is best effort)
 */
export const readStoredEntry = async <T>(key: string) => {
  try {
    return (await getCacheEntry<Stored<T>>(key))?.value ?? undefined;
  } catch (error) {
    logWarn(`Cache get failed for ${key}`, error);
    return undefined;
  }
};

/** The stored value, however old, without loading: undefined when none */
export const readStored = async <T>(key: string): Promise<T | undefined> =>
  (await readStoredEntry<T>(key))?.value;

type Options = Readonly<{
  /**
   * With a stored copy, wait at most this long for a fresh value, then
   * serve the copy (the load still stores its value when it ends). For a
   * write that must not wait on an upstream (the mark routes).
   */
  waitMs?: number | (() => number);
  /**
   * With a stored copy, the refresh's upstream calls go behind every other
   * call of the instance (`atLowPriority`): a read never queues the data it
   * lacks behind refreshes of data it has.
   */
  lowPriority?: boolean;
  /**
   * With a stored copy, only one Lambda refreshes it at a time: a claim on
   * the key (singleFlight.ts) lasting this many seconds; the others serve
   * the copy at once.
   */
  singleFlightSeconds?: number;
  /**
   * Without a stored copy, only one Lambda loads (a claim on the key) and
   * the others wait up to this long for its copy, then load themselves:
   * for reads of one shape that arrive together on different Lambdas (a
   * page's parallel API calls), so a burst costs one upstream call.
   */
  waitForPeerMs?: number;
  /** For this read, a copy stored longer ago than this is stale */
  maxAgeSeconds?: number;
  /**
   * False: a stale copy never stands in for the load (a failure throws, and
   * a load in flight is waited for), for a caller that stores what it reads
   * as read now (the series facts)
   */
  staleIfError?: boolean;
}>;

const PEER_POLL_MS = 100;

const loadKey = (key: string) => `load:${key}`;

/**
 * Claims the load of a missing copy, or waits for the Lambda that has the
 * claim to store its copy: 'mine' when this one claimed it (it releases the
 * claim when its load ends), undefined to load without the claim (the copy
 * didn't come in time, the peer's load ended without one, the claim failed)
 */
const peerCopy = async <T>(
  key: string,
  waitMs: number,
): Promise<Stored<T> | 'mine' | undefined> => {
  const claimed = await claim(loadKey(key), Math.ceil(waitMs / 1000) + 5).catch(
    () => undefined,
  );
  if (claimed !== false) {
    return claimed ? 'mine' : undefined;
  }
  const peer = claimKey(loadKey(key));
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    await sleep(PEER_POLL_MS);
    const entries = await getCacheEntries<Stored<T>>([key, peer]).catch(
      () => undefined,
    );
    const copy = entries?.get(key)?.value;
    if (copy) {
      return copy;
    }
    const loading = entries?.get(peer);
    if (!loading || loading.expired) {
      return undefined;
    }
  }
  return undefined;
};

export const readThroughStale = async <T>(
  key: string,
  freshSeconds: number | ((value: T) => number | false),
  keepSeconds: number,
  load: () => Promise<T>,
  {
    lowPriority = false,
    maxAgeSeconds,
    singleFlightSeconds,
    staleIfError = true,
    waitForPeerMs,
    waitMs,
  }: Options = {},
): Promise<T> => {
  const stored = await readStoredEntry<T>(key);
  const now = Date.now();
  const young = (copy: Stored<T>) =>
    maxAgeSeconds === undefined ||
    (copy.storedAt ?? 0) > now - maxAgeSeconds * 1000;
  if (stored && stored.freshUntil > now && young(stored)) {
    return stored.value;
  }
  // One load per key per instance (`dedupe`). While it runs, a stale copy
  // is served (stale-while-revalidate); a read with nothing to serve, or
  // that wants a younger copy than a fresh one, waits for it
  const flight = `readThroughStale:${key}`;
  const joining = isInFlight(flight);
  if (joining && staleIfError && stored && stored.freshUntil <= now) {
    return stored.value;
  }
  let claimedLoad = false;
  if (!joining && !stored && waitForPeerMs !== undefined) {
    const peer = await peerCopy<T>(key, waitForPeerMs);
    if (peer && peer !== 'mine') {
      return peer.value;
    }
    claimedLoad = peer === 'mine';
  }
  if (!joining && stored && singleFlightSeconds !== undefined) {
    const mine = await claim(`refresh:${key}`, singleFlightSeconds).catch(
      () => true,
    );
    if (!mine) {
      return stored.value;
    }
  }

  const run = () =>
    claimedLoad
      ? loadAndStore(key, freshSeconds, keepSeconds, load).finally(() =>
          release(loadKey(key)).catch((error: unknown) =>
            logWarn(`Releasing the load of ${key} failed`, error),
          ),
        )
      : loadAndStore(key, freshSeconds, keepSeconds, load);
  const loading = dedupe(flight, () =>
    stored && lowPriority ? atLowPriority(run) : run(),
  );
  if (stored && waitMs !== undefined) {
    // A late load still stores its value; its failure is at most logged
    loading.catch((error: unknown) =>
      logLoadFailure(`Serving a stored value for ${key}`, error),
    );
    const ms = typeof waitMs === 'function' ? waitMs() : waitMs;
    const outcome = await within(loading, ms).catch(() => undefined);
    return outcome && !outcome.timedOut ? outcome.value : stored.value;
  }
  try {
    return await loading;
  } catch (error) {
    if (stored && staleIfError) {
      logWarn(`Serving a stored value for ${key}`, error);
      return stored.value;
    }
    throw error;
  }
};

const loadAndStore = async <T>(
  key: string,
  freshSeconds: number | ((value: T) => number | false),
  keepSeconds: number,
  load: () => Promise<T>,
): Promise<T> => {
  const value = await load();

  const seconds =
    typeof freshSeconds === 'function' ? freshSeconds(value) : freshSeconds;
  if (seconds === false) {
    return value;
  }
  try {
    await setCacheItem(
      key,
      {
        freshUntil: Date.now() + seconds * 1000,
        storedAt: Date.now(),
        value,
      } satisfies Stored<T>,
      { ttl: keepSeconds },
    );
  } catch (error) {
    logWarn(`Cache set failed for ${key}`, error);
  }
  return value;
};
