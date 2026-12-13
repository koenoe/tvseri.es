import { createPrivateKey, sign } from 'node:crypto';

import { APPLE_ISSUER } from './endpoints';
import { APPLE_TEAM_ID } from './team';

/**
 * The Sign in with Apple key (a .p8 from the developer account) and its
 * team. Apple's client secret is a JWT signed with it, so nothing that
 * expires is ever stored.
 */
export type AppleKey = Readonly<{
  /** The key's 10-character id */
  keyId: string;
  /** The .p8 file's PEM text */
  privateKey: string;
  /** The developer team's 10-character id */
  teamId: string;
}>;

/** The value an SST secret holds until the owner sets it (infra/auth.ts) */
export const APPLE_UNSET = 'unset';

const isSet = (value: string | undefined): value is string =>
  !!value && value !== APPLE_UNSET;

/**
 * Our team's key from its two SST secrets (set by CI from the repo's
 * secrets): the key id, and the .p8 file in base64 on one line, so no
 * newline ever passes through a shell or `sst secret set`. Nothing when
 * either is unset, or when the .p8 doesn't decode to a key (logged): Apple
 * stays off rather than failing at the first sign-in.
 */
export const appleKeyFrom = (
  values: Readonly<{ keyId?: string; privateKeyBase64?: string }>,
): AppleKey | undefined => {
  if (!isSet(values.keyId) || !isSet(values.privateKeyBase64)) {
    return undefined;
  }
  const privateKey = Buffer.from(values.privateKeyBase64, 'base64').toString(
    'utf8',
  );
  try {
    createPrivateKey(privateKey);
  } catch (error) {
    // The error names the parse failure only, never the key
    console.error('APPLE KEY UNREADABLE', { cause: String(error) });
    return undefined;
  }
  return { keyId: values.keyId, privateKey, teamId: APPLE_TEAM_ID };
};

/**
 * Apple accepts up to six months; a day is plenty for a secret made on
 * demand, and a copy that leaks from a log is soon worthless
 */
const LIFETIME = 24 * 60 * 60;
/** A new secret once less than this is left, so none expires in flight */
const RENEW_BEFORE = 60 * 60;

const part = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

/**
 * Apple's client secret for one client (the website's Services ID or the
 * app's bundle id: the client a token was issued to), made from the key
 * and kept per client until an hour before it runs out.
 */
export function createAppleClientSecrets(
  key: AppleKey,
  now: () => number = Date.now,
): (clientId: string) => string {
  const signingKey = createPrivateKey(key.privateKey);
  const minted = new Map<string, Readonly<{ exp: number; secret: string }>>();

  return (clientId) => {
    const iat = Math.floor(now() / 1000);
    const kept = minted.get(clientId);
    if (kept && kept.exp - iat > RENEW_BEFORE) {
      return kept.secret;
    }
    const exp = iat + LIFETIME;
    const body = `${part({ alg: 'ES256', kid: key.keyId })}.${part({
      aud: APPLE_ISSUER,
      exp,
      iat,
      iss: key.teamId,
      sub: clientId,
    })}`;
    // JWS wants the raw r‖s signature, not DER
    const signature = sign('sha256', Buffer.from(body), {
      dsaEncoding: 'ieee-p1363',
      key: signingKey,
    }).toString('base64url');
    const secret = `${body}.${signature}`;
    minted.set(clientId, { exp, secret });
    return secret;
  };
}
