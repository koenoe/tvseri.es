/**
 * The API's 401 code for a token whose user is deleted or being deleted
 * (apps/api's auth middleware), also the `error` of the web's own 401 that
 * passes it on to the browser (`/api/me/library-ids`). The web ends a
 * session on it alone; any other 401 may be an auth outage.
 */
export const ACCOUNT_GONE = 'AccountGone';

type TokenLifetimes = Readonly<{
  /** An access token's life */
  access: number;
  /** A refresh token's life */
  refresh: number;
  /** The window in which a used refresh token is still accepted (concurrent refreshes) */
  reuse: number;
}>;

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

/**
 * The issuer's token lifetimes in seconds (apps/auth's OpenAuth `ttl`):
 * production's, and every other stage's (PR previews, local; short, so
 * expiry and refresh paths get exercised). The web's session timings (its refresh threshold, how long it
 * remembers a refresh verdict, the cookie's max-age) must fit inside every
 * stage's.
 */
export const ISSUER_TTL: Readonly<
  Record<'other' | 'production', TokenLifetimes>
> = {
  other: { access: 10 * MINUTE, refresh: DAY, reuse: 5 * MINUTE },
  production: { access: DAY, refresh: 365 * DAY, reuse: 5 * MINUTE },
};
