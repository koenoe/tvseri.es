import { createHash } from 'node:crypto';
import { APPLE_ISSUER } from '@tvseri.es/utils/apple';
import { errors, type JWTPayload, type JWTVerifyGetKey, jwtVerify } from 'jose';

import type { AppleIdentity } from './accounts';
import { AppleRefused, AppleUnavailable } from './errors';

// Apple has sent these as the string "true" as well as a boolean
const isTrue = (value: unknown) => value === true || value === 'true';

/**
 * Who a checked identity token names. Its issuer must be Apple's: OpenAuth's
 * OIDC provider checks the website's token's signature, audience and nonce
 * but not its issuer. An address counts only when Apple says it's verified.
 */
export function readAppleIdentity(payload: JWTPayload): AppleIdentity {
  if (payload.iss !== APPLE_ISSUER || typeof payload.sub !== 'string') {
    throw new AppleRefused('Not an Apple identity token');
  }
  const email =
    typeof payload.email === 'string' && payload.email
      ? payload.email
      : undefined;
  return {
    email,
    emailVerified: !!email && isTrue(payload.email_verified),
    sub: payload.sub,
  };
}

/**
 * The app sends Apple the SHA-256 of its nonce (lowercase hex) and us the
 * nonce itself, so the token's `nonce` claim proves the app asked for this
 * sign-in
 */
export const hashNonce = (nonce: string) =>
  createHash('sha256').update(nonce).digest('hex');

// Apple's keys couldn't be read: not the token's fault
const UNREADABLE_KEYS = [errors.JWKSTimeout, errors.JWKSInvalid];

/**
 * The app's identity token, checked as Apple asks: its signature against
 * Apple's keys, the issuer, the audience (the app's bundle id), the expiry,
 * and the nonce.
 */
export async function verifyAppleIdentityToken(
  token: string,
  options: Readonly<{
    audience: string;
    keys: JWTVerifyGetKey;
    nonce: string;
  }>,
): Promise<AppleIdentity> {
  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, options.keys, {
      algorithms: ['RS256'],
      audience: options.audience,
      issuer: APPLE_ISSUER,
    }));
  } catch (error) {
    const unreadable =
      !(error instanceof errors.JOSEError) ||
      UNREADABLE_KEYS.some((kind) => error instanceof kind);
    throw unreadable
      ? new AppleUnavailable('Apple’s keys could not be read', { cause: error })
      : new AppleRefused('The Apple identity token was refused', {
          cause: error,
        });
  }
  if (
    !options.nonce ||
    typeof payload.nonce !== 'string' ||
    payload.nonce !== hashNonce(options.nonce)
  ) {
    throw new AppleRefused('The Apple identity token’s nonce doesn’t match');
  }
  return readAppleIdentity(payload);
}
