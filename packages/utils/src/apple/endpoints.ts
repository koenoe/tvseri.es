/** Sign in with Apple's issuer: identity tokens' `iss`, client secrets' `aud` */
export const APPLE_ISSUER = 'https://appleid.apple.com';

/** Apple's keys for identity tokens (JWKS) */
export const APPLE_KEYS_URL = `${APPLE_ISSUER}/auth/keys`;

/** Trades an authorization code for Apple's tokens */
export const APPLE_TOKEN_URL = `${APPLE_ISSUER}/auth/token`;

/** Revokes a user's Apple token, ending the app's link to their Apple Account */
export const APPLE_REVOKE_URL = `${APPLE_ISSUER}/auth/revoke`;

/**
 * Where an account's Apple refresh tokens live: on the Users table, beside
 * the user, one item per user (`appleTokensKey`), keyed by the client each
 * was issued to and sealed (`sealedSecret`, service `apple`)
 */
export const APPLE_SEAL_SERVICE = 'apple';
