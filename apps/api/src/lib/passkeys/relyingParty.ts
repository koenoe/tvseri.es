import { passkeyOrigins } from '@tvseri.es/utils/passkeys';

export type RelyingParty = Readonly<{
  /** The RP ID: the stage's registrable domain */
  id: string;
  /** Where an add may run */
  origins: readonly string[];
}>;

/**
 * Where Settings adds passkeys: www and the app. Under `sst dev` the web is
 * `http://localhost:3000`, where a browser only accepts `localhost` as the
 * RP ID (the auth service's `SITE_URL` switches the same way); a passkey
 * made there can't sign in on the stage's auth pages.
 */
export function apiRelyingParty(): RelyingParty {
  if (process.env.SST_DEV === 'true') {
    return { id: 'localhost', origins: ['http://localhost:3000'] };
  }
  const domain = process.env.BASE_DOMAIN;
  if (!domain) {
    throw new Error('BASE_DOMAIN is not set (infra/api.ts)');
  }
  const origins = passkeyOrigins(domain);
  return { id: domain, origins: [origins.site, origins.app] };
}
