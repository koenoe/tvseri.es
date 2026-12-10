import 'server-only';

import {
  APP_ATTEST_CHALLENGE_LIFETIME_S,
  type AppAttestEnv,
  AppAttestEnvSchema,
  type AppAttestToken,
} from '@tvseri.es/schemas';
import { errors, jwtVerify, SignJWT } from 'jose';
import * as v from 'valibot';

/**
 * The web's half of App Attest: the challenges it hands the iOS app and the
 * app tokens it gives a genuine install, both HS256 tokens signed with
 * `APP_TOKEN_SECRET` (made by SST, infra/secrets.ts, and the web's alone).
 * The API checks the attestations and assertions and keeps the keys.
 *
 * A challenge is a token too, so asking for one writes nothing anywhere;
 * the API spends it (once) only when Apple's checks have passed.
 */

/**
 * The app token's header: not `Authorization`, which carries the member's
 * Bearer and stops Vercel's CDN keeping an answer, and never in `Vary`
 */
const APP_TOKEN_HEADER = 'x-app-token';

/**
 * An hour: what a token copied off a device buys a script, while a refresh
 * costs the app one local assertion and two small requests an hour of use
 */
const APP_TOKEN_LIFETIME_S = 60 * 60;

const ISSUER = 'tvseri.es';
const CHALLENGE_AUDIENCE = 'app-attest-challenge';
const TOKEN_AUDIENCE = 'app-token';

/** Thrown when the secret isn't set: no challenge or token can be made */
class IntegrityUnconfigured extends Error {
  constructor() {
    super('APP_TOKEN_SECRET is not set');
    this.name = 'IntegrityUnconfigured';
  }
}

const secretOrNull = (): Uint8Array | null => {
  const value = process.env.APP_TOKEN_SECRET;
  return value ? new TextEncoder().encode(value) : null;
};

const secret = (): Uint8Array => {
  const key = secretOrNull();
  if (!key) {
    throw new IntegrityUnconfigured();
  }
  return key;
};

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** 16 random bytes: Apple asks for at least that much in a challenge */
const nonce = () =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url');

/** A one-time challenge for an attestation or an assertion */
export const mintChallenge = (): Promise<string> =>
  new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience(CHALLENGE_AUDIENCE)
    .setExpirationTime(nowSeconds() + APP_ATTEST_CHALLENGE_LIFETIME_S)
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setJti(nonce())
    .sign(secret());

const verifyOptions = (audience: string) => ({
  algorithms: ['HS256'],
  audience,
  issuer: ISSUER,
});

/** Whether the challenge is one this server made and it is still live */
export async function isLiveChallenge(challenge: string): Promise<boolean> {
  try {
    await jwtVerify(challenge, secret(), verifyOptions(CHALLENGE_AUDIENCE));
    return true;
  } catch (error) {
    if (error instanceof IntegrityUnconfigured) {
      throw error;
    }
    return false;
  }
}

/** The app token for an attested key, and its life in seconds */
export const mintAppToken = async (
  keyId: string,
  env: AppAttestEnv,
): Promise<AppAttestToken> => ({
  expiresIn: APP_TOKEN_LIFETIME_S,
  token: await new SignJWT({ env })
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience(TOKEN_AUDIENCE)
    .setExpirationTime(nowSeconds() + APP_TOKEN_LIFETIME_S)
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setSubject(keyId)
    .sign(secret()),
});

/** What a request's app token says */
export type AppTokenCheck = Readonly<
  | { kind: 'valid'; env: AppAttestEnv; keyId: string }
  | { kind: 'missing' | 'expired' | 'invalid' | 'unconfigured' }
>;

const ClaimsSchema = v.object({ env: AppAttestEnvSchema, sub: v.string() });

/** One HMAC check, no I/O: the door runs it on every app request */
export async function checkAppToken(headers: Headers): Promise<AppTokenCheck> {
  const token = headers.get(APP_TOKEN_HEADER);
  if (!token) {
    return { kind: 'missing' };
  }
  const key = secretOrNull();
  if (!key) {
    return { kind: 'unconfigured' };
  }
  try {
    const { payload } = await jwtVerify(
      token,
      key,
      verifyOptions(TOKEN_AUDIENCE),
    );
    const claims = v.safeParse(ClaimsSchema, payload);
    return claims.success
      ? { env: claims.output.env, keyId: claims.output.sub, kind: 'valid' }
      : { kind: 'invalid' };
  } catch (error) {
    return error instanceof errors.JWTExpired
      ? { kind: 'expired' }
      : { kind: 'invalid' };
  }
}
