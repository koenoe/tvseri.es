import {
  APPLE_TV_WATCH_PROVIDER,
  BBC_IPLAYER_WATCH_PROVIDER,
  DISNEY_PLUS_WATCH_PROVIDER,
  HBO_MAX_WATCH_PROVIDER,
  NETFLIX_WATCH_PROVIDER,
  PARAMOUNT_PLUS_WATCH_PROVIDER,
  PRIME_VIDEO_WATCH_PROVIDER,
} from '@tvseri.es/constants';
import {
  CONNECTION_SERVICES,
  type ConnectionService,
} from '@tvseri.es/schemas';

type Named = Readonly<{ id: number; name: string }>;

/** A connectable service as a TMDB watch provider (what a sync writes, what linking adds) */
type ConnectionProvider = Named & Readonly<{ logoPath: string }>;

export const CONNECTION_PROVIDERS: Readonly<
  Record<ConnectionService, ConnectionProvider>
> = {
  appletv: APPLE_TV_WATCH_PROVIDER,
  bbc: BBC_IPLAYER_WATCH_PROVIDER,
  disney: DISNEY_PLUS_WATCH_PROVIDER,
  hbomax: HBO_MAX_WATCH_PROVIDER,
  netflix: NETFLIX_WATCH_PROVIDER,
  paramount: PARAMOUNT_PLUS_WATCH_PROVIDER,
  prime: PRIME_VIDEO_WATCH_PROVIDER,
};

/**
 * The same service: by TMDB id, or by name (TMDB gives some services another
 * id per region)
 */
export const sameService = (a: Named, b: Named): boolean =>
  a.id === b.id || a.name.toLowerCase() === b.name.toLowerCase();

/**
 * TMDB lists Netflix's plan with ads apart (1796, "Netflix Standard with
 * Ads", "basic" before): the same account, so the same sync
 */
const NETFLIX_WITH_ADS = /^netflix (?:basic|standard) with ads$/i;

const isNetflixWithAds = (provider: Named) =>
  provider.id === 1796 || NETFLIX_WITH_ADS.test(provider.name.trim());

/**
 * The names the services call themselves, which TMDB uses in some regions
 * ("Paramount+", "Disney+"): exact names only, never a channel inside
 * another service ("Paramount+ Amazon Channel")
 */
const OWN_NAMES: Readonly<Record<string, ConnectionService>> = {
  'apple tv+': 'appletv',
  'disney+': 'disney',
  'paramount+': 'paramount',
  'prime video': 'prime',
};

/** The connectable service a provider is, or null (one that can't sync) */
export const connectionServiceOf = (
  provider: Named,
): ConnectionService | null => {
  if (isNetflixWithAds(provider)) {
    return 'netflix';
  }
  const own = OWN_NAMES[provider.name.trim().toLowerCase()];
  if (own) {
    return own;
  }
  return (
    CONNECTION_SERVICES.find((service) =>
      sameService(CONNECTION_PROVIDERS[service], provider),
    ) ?? null
  );
};

/**
 * The service a provider is the same pick as, in any region: the
 * connectable service it is (Prime Video under 9 and 119), but never a plan
 * of one (Netflix with Ads syncs as Netflix, yet is its own pick: owner,
 * 16 Dec). Plans of other services (an "Amazon Channel", a "Basic" tier)
 * have no connectable service, so they never merge either.
 */
export const pickedServiceOf = (provider: Named): ConnectionService | null =>
  isNetflixWithAds(provider) ? null : connectionServiceOf(provider);

/**
 * A provider's key in the constants' provider tables (its colour, its
 * order): the service it is the same pick as (a plan such as Netflix with
 * Ads keeps its own), else TMDB's name for it. An answer cached without an
 * id is read by its name alone.
 */
export const providerKeyOf = (
  provider: Readonly<{ id?: number | null; name: string }>,
): string =>
  pickedServiceOf({ id: provider.id ?? -1, name: provider.name }) ??
  provider.name;

/**
 * TMDB's Plex (538): Plex's free catalogue, not the member's media server.
 * The server's scrobbles don't mean the member watches there, so it is no
 * `ConnectionService` (never pinned): a row only links to the Plex card.
 */
const PLEX_PROVIDER: Named = { id: 538, name: 'Plex' };

/** Plex under TMDB's other names for it */
const PLEX_CHANNEL = 'plex channel';

export const isPlexProvider = (provider: Named): boolean =>
  sameService(PLEX_PROVIDER, provider) ||
  provider.name.trim().toLowerCase() === PLEX_CHANNEL;
