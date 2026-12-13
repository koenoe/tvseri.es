import { APPLE_TOKEN_URL } from '@tvseri.es/utils/apple';
import { decodeJwt } from 'jose';

import { AppleRefused, AppleUnavailable } from './errors';

/** What the authorization code earned: the token to revoke on deletion, and whose it is */
export type AppleGrant = Readonly<{ refreshToken: string; sub: string }>;

export type AppleCodeExchange = (
  input: Readonly<{
    clientId: string;
    code: string;
    /** The website's callback; the app's native code has none */
    redirectUri?: string;
  }>,
) => Promise<AppleGrant>;

const TIMEOUT_MS = 5000;

/**
 * Trades an authorization code at Apple's token endpoint (single use, five
 * minutes), which also proves the sign-in wasn't replayed. The identity
 * token in its answer came straight from Apple over TLS, so its `sub` is
 * read without another signature check (OIDC Core 3.1.3.7).
 */
export function createAppleCodeExchange(
  clientSecret: (clientId: string) => string,
  // Looked up per call: the exchange is kept for the container's life
  fetcher: typeof fetch = (...args) => fetch(...args),
): AppleCodeExchange {
  return async ({ clientId, code, redirectUri }) => {
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret(clientId),
      code,
      grant_type: 'authorization_code',
      ...(redirectUri && { redirect_uri: redirectUri }),
    });
    let res: Response;
    try {
      res = await fetcher(APPLE_TOKEN_URL, {
        body,
        headers: { Accept: 'application/json' },
        method: 'POST',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw new AppleUnavailable('Apple’s token endpoint is unreachable', {
        cause: error,
      });
    }
    const answer: unknown = await res.json().catch(() => undefined);
    const fields =
      typeof answer === 'object' && answer !== null
        ? (answer as Record<string, unknown>)
        : {};
    // A bad code is the person's sign-in; a refused client secret is ours
    if (res.status === 400 && fields.error !== 'invalid_client') {
      throw new AppleRefused(`Apple refused the code: ${String(fields.error)}`);
    }
    if (!res.ok) {
      throw new AppleUnavailable(
        `Apple’s token endpoint answered ${res.status}`,
      );
    }
    const sub =
      typeof fields.id_token === 'string'
        ? decodeJwt(fields.id_token).sub
        : undefined;
    if (typeof fields.refresh_token !== 'string' || !sub) {
      throw new AppleUnavailable('Apple’s token answer is incomplete');
    }
    return { refreshToken: fields.refresh_token, sub };
  };
}
