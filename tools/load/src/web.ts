import { type CdnOutcome, createCdn, type OriginAnswer } from './cdn';

/**
 * A small model of the web on Vercel, in front of the API rig: what of a
 * page or a route handler reaches the API.
 *
 * - A request to a public route goes through Vercel's CDN (the same model as
 *   CloudFront's, `cdn.ts`), keyed by its URL; a miss, or a private request,
 *   runs a function (Vercel bills each run).
 * - A function's reads are its loaders' API calls. A `use cache` loader is
 *   kept by its function and arguments (`key`), for its life, one fill at a
 *   time (Next's cache handler waits on a pending fill); a read without
 *   `use cache` goes to the API every time.
 * - One cache for every web function: Next's default handler is in memory
 *   per instance, so this is the warm-instance case; a cold instance
 *   misses as the `cold` batch does.
 *
 * Not modelled: rendering cost, Server Actions (the same in every journey),
 * the browser's own cache.
 */

/** One of a function's loader reads */
export type Read = Readonly<{
  /** The API path it asks */
  path: string;
  /** The viewer it asks as (a private read, never cached) */
  as?: string;
  /** `use cache`: the loader's identity and its life */
  cache?: Readonly<{ key: string; lifeMs: number }>;
}>;

/** A request the browser makes to the web */
export type WebRequest = Readonly<{
  kind: string;
  /** Its URL: the CDN's key when public */
  url: string;
  /** Kept by the CDN for this life (a public route); else a function each time */
  publicLifeMs?: number;
  reads: ReadonlyArray<Read>;
}>;

export type ApiSend = (
  read: Read,
) => Promise<OriginAnswer & Readonly<{ outcome: CdnOutcome | 'throttled' }>>;

/** A failed read is kept only for the outage life */
const OUTAGE_MS = 30_000;

export const createWeb = (api: ApiSend, now: () => number) => {
  const stats = {
    apiReads: 0,
    cdnHits: 0,
    functionRuns: 0,
    requests: 0,
    useCacheHits: 0,
    useCacheMisses: 0,
  };
  const entries = new Map<string, { until: number; value: Promise<number> }>();

  const cached = (read: Read & { cache: NonNullable<Read['cache']> }) => {
    const at = now();
    const entry = entries.get(read.cache.key);
    if (entry && entry.until > at) {
      stats.useCacheHits++;
      return entry.value;
    }
    stats.useCacheMisses++;
    stats.apiReads++;
    const value = api(read).then((answer) => answer.status);
    const pending = { until: Number.POSITIVE_INFINITY, value };
    entries.set(read.cache.key, pending);
    void value.then(
      (status) => {
        pending.until =
          now() +
          (status >= 500 || status === 429 ? OUTAGE_MS : read.cache.lifeMs);
      },
      // A fill that threw would otherwise hold its key for good: the next
      // read tries again, as Next's handler does after a failed fill
      () => {
        if (entries.get(read.cache.key) === pending) {
          entries.delete(read.cache.key);
        }
      },
    );
    return value;
  };

  const perform = (read: Read) => {
    if (read.cache && !read.as) {
      return cached({ ...read, cache: read.cache });
    }
    stats.apiReads++;
    return api(read).then((answer) => answer.status);
  };

  /** A function run: its reads, in parallel, as a route handler's loaders */
  const run = async (request: WebRequest): Promise<OriginAnswer> => {
    stats.functionRuns++;
    const statuses = await Promise.all(request.reads.map(perform));
    const failed = statuses.some((status) => status >= 500 || status === 429);
    const life = request.publicLifeMs;
    return {
      body: '',
      cacheControl:
        life && !failed
          ? `public, s-maxage=${Math.round(life / 1000)}, stale-while-revalidate=21600`
          : failed && life
            ? `public, s-maxage=${OUTAGE_MS / 1000}`
            : 'private, no-store',
      status: 200,
    };
  };

  const byUrl = new Map<string, WebRequest>();
  const cdn = createCdn(async (url) => {
    const request = byUrl.get(url);
    if (!request) throw new Error(`no request for ${url}`);
    return run(request);
  }, now);

  const request = async (webRequest: WebRequest) => {
    stats.requests++;
    if (!webRequest.publicLifeMs) {
      await run(webRequest);
      return;
    }
    byUrl.set(webRequest.url, webRequest);
    const answer = await cdn.request(webRequest.url);
    if (answer.outcome === 'hit' || answer.outcome === 'stale') {
      stats.cdnHits++;
    }
  };

  const resetStats = () => {
    for (const key of Object.keys(stats) as Array<keyof typeof stats>) {
      stats[key] = 0;
    }
  };

  return { request, resetStats, stats: () => ({ ...stats }) };
};
