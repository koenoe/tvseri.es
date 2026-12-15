import type { Provider } from '@openauthjs/openauth/provider/provider';
import type { StorageAdapter } from '@openauthjs/openauth/storage/storage';

import { clientOf } from '../allowClient';
import type { PasskeyRefusal, PasskeyResult, PasskeySignIn } from './signIn';

/** The issuer's key for the sign-in pages' passkey (`/passkey/*`) */
export const PASSKEY = 'passkey';

/** The issuer's key for the app's passkey (`/token`'s `provider`) */
export const PASSKEY_NATIVE = 'passkey_native';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** A refusal as JSON (RFC 6749 §5.2's shape), for the page and the app */
const passkeyRefusalResponse = (refusal: PasskeyRefusal) =>
  Response.json(
    {
      error: refusal.error,
      error_description: refusal.description,
      ...(refusal.unknown && { unknown_passkey: true }),
    },
    {
      headers: NO_STORE,
      status: refusal.error === 'temporarily_unavailable' ? 503 : 400,
    },
  );

/**
 * The sign-in pages' passkey, a provider of its own (OpenAuth has none):
 * - `POST /passkey/options`: request options with a single-use challenge,
 *   which keeps nothing (the start page asks on every load); the app asks
 *   here too, with no sign-in cookie;
 * - `POST /passkey/verify`: the browser's assertion as JSON, its network's
 *   tries capped (`source`, as the code sends'). A good one goes through
 *   OpenAuth's `success` like any provider (the code to the client); a
 *   refusal is answered as JSON for the page to show.
 * No `/authorize` page: the start page's script starts it.
 */
export function PasskeyProvider(
  signIn: PasskeySignIn,
  source: (req: Request) => string | undefined,
): Provider<Extract<PasskeyResult, { ok: true }>> {
  return {
    init(route, ctx) {
      route.post('/options', async (c) =>
        c.json(await signIn.options(), 200, NO_STORE),
      );
      route.post('/verify', async (c) => {
        const posted: unknown = await c.req.json().catch(() => undefined);
        const result = await signIn.verify(
          ctx.storage,
          posted,
          source(c.req.raw),
        );
        if (!result.ok) {
          return passkeyRefusalResponse(result);
        }
        return ctx.success(c, result);
      });
    },
    type: PASSKEY,
  };
}

/**
 * The app's passkey, through OpenAuth's own token path (the
 * `client_credentials` grant on `/token`), so its tokens are minted, stored
 * and refreshed like every other sign-in's. The app sends `client_id` (a
 * native client), `client_secret` (the assertion's signature),
 * `credential_id`, `client_data_json`, `authenticator_data` and, when the
 * passkey has one, `user_handle`: all base64url. It never throws; a refusal
 * is passed on for `success` to answer as JSON.
 */
export function PasskeyNativeProvider(
  signIn: PasskeySignIn,
): Provider<PasskeyResult> {
  // OpenAuth hands providers its storage at init; `client` has no context
  let storage: StorageAdapter | undefined;
  return {
    async client({ clientID, clientSecret, params }) {
      if (!clientOf(clientID)?.native) {
        return {
          description: 'Not a native client',
          error: 'invalid_client',
          ok: false,
        };
      }
      if (!storage) {
        return {
          description: 'Passkey sign-in is unavailable, try again',
          error: 'temporarily_unavailable',
          ok: false,
        };
      }
      return signIn.verify(storage, {
        id: params.credential_id,
        rawId: params.credential_id,
        response: {
          authenticatorData: params.authenticator_data,
          clientDataJSON: params.client_data_json,
          signature: clientSecret,
          userHandle: params.user_handle || undefined,
        },
        type: 'public-key',
      });
    },
    init(_route, ctx) {
      storage = ctx.storage;
    },
    type: PASSKEY_NATIVE,
  };
}
