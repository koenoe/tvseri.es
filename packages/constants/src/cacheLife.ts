/**
 * How soon a placeholder answer is replaced: the web's failed-read life
 * (`unavailable`) and the API's stand-in life (`standIn`) are one window,
 * so the real answer takes over on both sides together.
 */
const OUTAGE_SECONDS = 30;

/**
 * How long the CDN keeps a user's stats (`stats`) and their year's card
 * (`statsCard`): one value, so a shared card is never staler than the page.
 */
const STATS_CDN_SECONDS = 86400;

/**
 * Cache life durations in seconds.
 * Single source of truth for API Cache-Control headers and Next.js cacheLife.
 *
 * Each profile defines:
 * - maxAge / sMaxAge: how long the response is considered fresh
 * - staleWhileRevalidate: how long stale content can be served while revalidating
 */
export const CACHE_LIFE = {
  /**
   * The web's `use cache` profile for `readAppConfig()` (read by `/api/app/*`'s
   * build gate): 5 minutes fresh, 5 more served stale while revalidating
   * against CloudFront (`configOrigin`). Also the CDN life of the app's copy
   * (`/api/app/config`): the two lives stack, so an edit usually reaches the
   * apps within 10 minutes, 20 at worst.
   */
  config: {
    maxAge: 300,
    sMaxAge: 300,
    staleWhileRevalidate: 300,
  },
  /**
   * `GET /config` at CloudFront (API only): kept at the edge for 1 year and
   * purged on edit via `pnpm app-config edit` (or alone, `pnpm app-config
   * purge`), never kept by browsers, 24 h SWR/stale-if-error so upstream
   * wobbles never drop the edge copy.
   */
  configOrigin: {
    maxAge: 0,
    sMaxAge: 31536000,
    staleWhileRevalidate: 86400,
  },
  /** 1 year: dominant colours, fingerprints, content that never changes. */
  immutable: {
    maxAge: 31536000,
    sMaxAge: 31536000,
    staleWhileRevalidate: 0,
  },

  /**
   * 3h, SWR 24h: Trending, whose order is the owner's MDBList list. The API's
   * stored list, its CDN copy and the web's reads stack, so a day each showed
   * an edit days late. Home regenerates about this often anyway
   * (`untilUtcMidnight`).
   */
  list: {
    maxAge: 10800,
    sMaxAge: 10800,
    staleWhileRevalidate: 86400,
  },

  /**
   * 1 month, SWR 24h: collections, genres, countries, languages (reference
   * data).
   */
  long: {
    maxAge: 2629800,
    sMaxAge: 2629800,
    staleWhileRevalidate: 86400,
  },

  /**
   * 1 week, SWR 24h: discover, search, person, keywords, credits (semi-static
   * content).
   */
  medium: {
    maxAge: 604800,
    sMaxAge: 604800,
    staleWhileRevalidate: 86400,
  },
  /** 24h, no SWR: freshness matters more for metrics dashboards. */
  metrics: {
    maxAge: 86400,
    sMaxAge: 86400,
    staleWhileRevalidate: 0,
  },

  /**
   * An answer built from incomplete data (some lookups failed; API only):
   * the browser keeps it 5 minutes, the CDN and the Cache table an hour, no
   * stale serving, so the next visit after that rebuilds it.
   */
  partial: {
    maxAge: 300,
    sMaxAge: 3600,
    staleWhileRevalidate: 0,
  },

  /**
   * A username's public identity (`GET /user/by-username/:username`, API
   * only): a minute at the CDN, so a signed-out profile visit doesn't reach
   * the API each time and a rename shows within a minute; a name nobody has
   * is a cached 404 for as long.
   */
  profileLookup: {
    maxAge: 60,
    sMaxAge: 60,
    staleWhileRevalidate: 600,
  },

  /** 24h, SWR 6h: series details, ratings (daily updates). */
  short: {
    maxAge: 86400,
    sMaxAge: 86400,
    staleWhileRevalidate: 21600,
  },

  /**
   * Another day's build standing in for the asked day's (API only,
   * `readThroughDay`): never kept by the browser, at the CDN only as long as
   * an outage (`unavailable`), no stale serving, so the asked day's build
   * shows as soon as it is stored.
   */
  standIn: {
    maxAge: 0,
    sMaxAge: OUTAGE_SECONDS,
    staleWhileRevalidate: 0,
  },

  /** 24h, SWR 7 days: public profile data that updates daily. */
  stats: {
    maxAge: 86400,
    sMaxAge: STATS_CDN_SECONDS,
    staleWhileRevalidate: 604800,
  },

  /**
   * A year's stats card image (web route only): the same for every viewer.
   * The browser keeps it an hour, so reopening the share dialog is free; the
   * CDN a day (as `stats`) and stale for at most a day more, since a mark
   * never purges the CDN's copy.
   */
  statsCard: {
    maxAge: 3600,
    sMaxAge: STATS_CDN_SECONDS,
    staleWhileRevalidate: 86400,
  },

  /**
   * The web's stats reads that must stay current (web only): the years
   * list, the sidebar counts, the Stats page's user and the owner's time
   * zone. Fresh for 5 minutes, the shortest life Next still prerenders,
   * then served stale for a day while it revalidates; a mark expires them
   * (`stats:{id}`). The Stats page renders per request from these reads,
   * so each is refetched on the first visit 5 minutes after it was read.
   */
  statsCurrent: {
    maxAge: 300,
    sMaxAge: 300,
    staleWhileRevalidate: 86400,
  },

  /**
   * An API read that failed (web loaders only, `tryApi`): revalidated 30
   * seconds on, by the next visit rather than a retry, until the API answers
   * and the section's own profile takes over. Only `revalidate` is short:
   * `expire` (sMaxAge + SWR) and `stale` (maxAge) stay at 5 minutes or more,
   * so Next keeps the placeholder in the prerender and the static shell.
   */
  unavailable: {
    maxAge: 300,
    sMaxAge: OUTAGE_SECONDS,
    staleWhileRevalidate: 86400,
  },
} as const;

export type CacheLifeProfile = keyof typeof CACHE_LIFE;

/**
 * A life in a profile's terms, for the one life that isn't a profile: an
 * answer that names the UTC day (`untilUtcMidnight` in the web), whose
 * freshness runs to midnight
 */
type CacheLifeSpan = Readonly<{
  maxAge: number;
  sMaxAge: number;
  staleWhileRevalidate: number;
}>;

type CacheControlOptions = Readonly<{
  /**
   * `public` (default): browser and CDN. `private`: the browser only, for
   * anything user-specific. `cdn`: the CDN only, no `max-age`, so browsers
   * always revalidate with the CDN.
   */
  scope?: 'public' | 'private' | 'cdn';
  /** Also serve the stale copy when the origin errors, for the same window */
  staleIfError?: boolean;
}>;

/**
 * The Cache-Control header for a `CACHE_LIFE` profile: the one builder for
 * the API's and the web's headers, so a profile means the same everywhere.
 *
 * @example
 * cacheControlHeader('short', { staleIfError: true })
 * // => 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=21600, stale-if-error=21600'
 *
 * @example
 * cacheControlHeader('medium', { scope: 'cdn' })
 * // => 'public, s-maxage=604800, stale-while-revalidate=86400'
 *
 * The life can be a span instead of a profile (see `CacheLifeSpan`).
 */
export const cacheControlHeader = (
  profile: CacheLifeProfile | CacheLifeSpan,
  { scope = 'public', staleIfError = false }: CacheControlOptions = {},
): string => {
  const { maxAge, sMaxAge, staleWhileRevalidate } =
    typeof profile === 'string' ? CACHE_LIFE[profile] : profile;

  if (scope === 'private') {
    return `private, max-age=${maxAge}`;
  }

  const parts = ['public'];
  if (scope === 'public') {
    parts.push(`max-age=${maxAge}`);
  }
  parts.push(`s-maxage=${sMaxAge}`);
  if (staleWhileRevalidate > 0) {
    parts.push(`stale-while-revalidate=${staleWhileRevalidate}`);
    if (staleIfError) {
      parts.push(`stale-if-error=${staleWhileRevalidate}`);
    }
  }
  if (profile === 'immutable') {
    parts.push('immutable');
  }
  return parts.join(', ');
};
