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
export type ConnectionProvider = Named & Readonly<{ logoPath: string }>;

/** Each connectable service's TMDB provider */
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

/** The connectable service a provider is, or null (one that can't sync) */
export const connectionServiceOf = (
  provider: Named,
): ConnectionService | null => {
  if (provider.id === 1796 || NETFLIX_WITH_ADS.test(provider.name.trim())) {
    return 'netflix';
  }
  return (
    CONNECTION_SERVICES.find((service) =>
      sameService(CONNECTION_PROVIDERS[service], provider),
    ) ?? null
  );
};
