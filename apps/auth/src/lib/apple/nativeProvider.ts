import type { Provider } from '@openauthjs/openauth/provider/provider';
import type { JWTVerifyGetKey } from 'jose';

import { clientOf } from '../allowClient';
import type { AppleIdentity } from './accounts';
import { AppleRefused } from './errors';
import { verifyAppleIdentityToken } from './identity';

/** The issuer's key for the app's own Apple button (`/token`'s `provider`) */
export const APPLE_NATIVE = 'apple_native';

/** An answer `/token` gives the app as JSON (RFC 6749 §5.2), never a page */
export type AppleNativeRefusal = Readonly<{
  error:
    | 'invalid_client'
    | 'invalid_grant'
    | 'invalid_request'
    | 'temporarily_unavailable';
  description: string;
}>;

/** What the provider hands `success`: a checked sign-in, or why not */
export type AppleNativeResult =
  | Readonly<{
      ok: true;
      /** The app's bundle id: Apple's client for this code */
      clientId: string;
      code: string;
      identity: AppleIdentity;
      name?: string;
    }>
  | (AppleNativeRefusal & Readonly<{ ok: false }>);

/** An Apple failure as `/token`'s answer: the person's (400) or Apple's (503) */
export function refusalFor(error: unknown): AppleNativeRefusal & { ok: false } {
  if (error instanceof AppleRefused) {
    return { description: error.message, error: 'invalid_grant', ok: false };
  }
  console.error('Apple sign-in unavailable', error);
  return {
    description: 'Sign in with Apple is unavailable, try again',
    error: 'temporarily_unavailable',
    ok: false,
  };
}

// A name the app formats from Apple's: plenty for any real one
const NAME_MAX = 100;

/**
 * The app's own Sign in with Apple button, through OpenAuth's own token
 * path (the `client_credentials` grant on `/token`), so its tokens are
 * minted, stored and refreshed like every other sign-in's. The app sends:
 * `client_id` (a native client), `client_secret` (Apple's identity token),
 * `code` (Apple's authorization code), `nonce` (the one it hashed into the
 * request) and, the first time only, `name`.
 *
 * It never throws: OpenAuth's error handler expects a browser sign-in, so
 * a refusal, or Apple being unreachable, is passed on for `success` to
 * answer as JSON.
 */
export function AppleNativeProvider(
  options: Readonly<{ keys: JWTVerifyGetKey }>,
): Provider<AppleNativeResult> {
  return {
    client: async ({ clientID, clientSecret, params }) => {
      const bundleId = clientOf(clientID)?.bundleId;
      if (!bundleId) {
        return {
          description: 'Not a native client',
          error: 'invalid_client',
          ok: false,
        };
      }
      if (!params.code) {
        return {
          description: 'Missing code',
          error: 'invalid_request',
          ok: false,
        };
      }
      try {
        const identity = await verifyAppleIdentityToken(clientSecret, {
          audience: bundleId,
          keys: options.keys,
          nonce: params.nonce ?? '',
        });
        const name = params.name?.trim().slice(0, NAME_MAX);
        return {
          clientId: bundleId,
          code: params.code,
          identity,
          ok: true,
          ...(name && { name }),
        };
      } catch (error) {
        return refusalFor(error);
      }
    },
    // No pages: the app talks to `/token` only
    init: () => {},
    type: 'apple',
  };
}
