import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  Storage,
  type StorageAdapter,
} from '@openauthjs/openauth/storage/storage';
import {
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type { User } from '@tvseri.es/schemas';
import {
  PASSKEY_CHALLENGE_TTL,
  type StoredPasskey,
} from '@tvseri.es/utils/passkeys';

type SignedIn = Pick<User, 'id' | 'role'>;

/** The relying party a sign-in is checked against */
export type PasskeyRelyingParty = Readonly<{
  /** The RP ID: the stage's registrable domain (`localhost` in tests) */
  id: string;
  /** The sign-in pages' origin and the app's (`https://<rp id>`) */
  origins: readonly string[];
}>;

/** What a sign-in reads and writes of the account's passkeys */
export type PasskeyAccounts = Readonly<{
  /** The passkey and its account, from the passkey's claim */
  find: (
    id: string,
  ) => Promise<
    Readonly<{ passkey: StoredPasskey; userId: string }> | undefined
  >;
  /**
   * Moves the counter and the last use, only while the counter is still
   * `from`: two sign-ins with one assertion can't both pass
   */
  recordUse: (
    userId: string,
    id: string,
    use: Readonly<{ at: string; from: number; to: number }>,
  ) => Promise<boolean>;
  /** The account, or null when it's gone or being deleted */
  findUser: (userId: string) => Promise<SignedIn | null>;
}>;

/** Why a passkey didn't sign in: each is `invalid_grant` to OpenAuth */
export type PasskeyRefusal = Readonly<{
  ok: false;
  error:
    | 'invalid_client'
    | 'invalid_grant'
    | 'invalid_request'
    | 'temporarily_unavailable';
  description: string;
  /**
   * The passkey isn't on any account (removed in Settings): the page asks
   * the browser to forget it (`signalUnknownCredential`)
   */
  unknown?: true;
}>;

export type PasskeyResult =
  | Readonly<{ ok: true; user: SignedIn }>
  | PasskeyRefusal;

const refuse = (
  description: string,
  extra: Partial<Pick<PasskeyRefusal, 'error' | 'unknown'>> = {},
): PasskeyRefusal => ({
  description,
  error: 'invalid_grant',
  ok: false,
  ...extra,
});

/** A spent challenge's marker, kept as long as the challenge could work */
const SPENT_KEY = 'passkey:spent';

/** A network's sign-in tries per hour, for `PASSKEY_SOURCE_TRIES` */
const SOURCE_KEY = 'passkey:source-tries';

const HOUR = 60 * 60;

/**
 * Sign-in tries a network (`sendSourceFor`) gets an hour: far above a
 * household's or an office's, low enough that nobody can make us read and
 * write for each forged answer without end
 */
export const PASSKEY_SOURCE_TRIES = 60;

const NONCE_BYTES = 16;
const EXPIRY_BYTES = 8;
const MAC_BYTES = 32;
const CHALLENGE_BYTES = NONCE_BYTES + EXPIRY_BYTES + MAC_BYTES;

const TRANSPORTS: ReadonlySet<string> = new Set<AuthenticatorTransport>([
  'ble',
  'hybrid',
  'internal',
  'nfc',
  'usb',
]);

const isTransport = (value: string): value is AuthenticatorTransport =>
  TRANSPORTS.has(value);

/** The challenge the browser or the app signed, from its client data */
const signedChallenge = (clientDataJSON: string): string | undefined => {
  try {
    const data: unknown = JSON.parse(
      Buffer.from(clientDataJSON, 'base64url').toString('utf8'),
    );
    return typeof data === 'object' &&
      data !== null &&
      'challenge' in data &&
      typeof data.challenge === 'string'
      ? data.challenge
      : undefined;
  } catch {
    return undefined;
  }
};

const macOf = (key: string, signed: Uint8Array) =>
  createHmac('sha256', key).update(signed).digest();

/**
 * A challenge that carries its own proof: a nonce, its expiry (epoch ms)
 * and our MAC over both. The start page asks for one on every load (the
 * email field's autofill), so giving one keeps nothing; only an answer
 * spends it.
 */
const signedChallengeBytes = (key: string): Uint8Array<ArrayBuffer> => {
  const signed = Buffer.alloc(NONCE_BYTES + EXPIRY_BYTES);
  randomBytes(NONCE_BYTES).copy(signed);
  signed.writeBigUInt64BE(
    BigInt(Date.now() + PASSKEY_CHALLENGE_TTL * 1000),
    NONCE_BYTES,
  );
  return new Uint8Array(Buffer.concat([signed, macOf(key, signed)]));
};

/** Whether we gave this challenge (our MAC) and it hasn't expired */
const isOurLiveChallenge = (key: string, challenge: string): boolean => {
  const bytes = Buffer.from(challenge, 'base64url');
  if (bytes.length !== CHALLENGE_BYTES) {
    return false;
  }
  const signed = bytes.subarray(0, NONCE_BYTES + EXPIRY_BYTES);
  if (!timingSafeEqual(bytes.subarray(signed.length), macOf(key, signed))) {
    return false;
  }
  return Number(signed.readBigUInt64BE(NONCE_BYTES)) > Date.now();
};

/**
 * The one request that marks the challenge spent claims it (the patch's
 * atomic `count`, capped at 1), so an assertion can be used once, whatever
 * its counter says: synced passkeys report 0 forever.
 */
const claimChallenge = async (
  storage: StorageAdapter,
  challenge: string,
): Promise<boolean> =>
  (await Storage.count(
    storage,
    [SPENT_KEY, challenge],
    1,
    PASSKEY_CHALLENGE_TTL,
  )) !== undefined;

/** A try from this network this hour, false past `PASSKEY_SOURCE_TRIES` */
const takeSourceTry = async (
  storage: StorageAdapter,
  source: string | undefined,
): Promise<boolean> =>
  !source ||
  (await Storage.count(
    storage,
    [SOURCE_KEY, source, String(Math.floor(Date.now() / (HOUR * 1000)))],
    PASSKEY_SOURCE_TRIES,
    HOUR,
  )) !== undefined;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

const optionalString = (value: unknown) =>
  typeof value === 'string' ? value : undefined;

/** A browser's or the app's assertion, read from what was posted */
function readAssertion(value: unknown): AuthenticationResponseJSON | undefined {
  if (!isRecord(value) || !isRecord(value.response)) {
    return undefined;
  }
  const { id, rawId, response, type } = value;
  const { authenticatorData, clientDataJSON, signature, userHandle } = response;
  if (
    typeof id !== 'string' ||
    typeof rawId !== 'string' ||
    type !== 'public-key' ||
    typeof authenticatorData !== 'string' ||
    typeof clientDataJSON !== 'string' ||
    typeof signature !== 'string'
  ) {
    return undefined;
  }
  return {
    clientExtensionResults: {},
    id,
    rawId,
    response: {
      authenticatorData,
      clientDataJSON,
      signature,
      userHandle: optionalString(userHandle),
    },
    type,
  };
}

/**
 * SimpleWebAuthn's check of one assertion against a stored passkey: the
 * challenge, origin and RP ID, presence and verification, the signature
 * and a counter that never goes back (unless both are 0). Throws when any
 * of it doesn't hold; the new counter otherwise.
 */
export async function checkPasskeyAssertion({
  challenge,
  id,
  passkey,
  response,
  rp,
}: Readonly<{
  challenge: string;
  id: string;
  passkey: Pick<StoredPasskey, 'counter' | 'publicKey' | 'transports'>;
  response: AuthenticationResponseJSON;
  rp: PasskeyRelyingParty;
}>): Promise<number> {
  const verification = await verifyAuthenticationResponse({
    credential: {
      counter: passkey.counter,
      id,
      publicKey: new Uint8Array(passkey.publicKey),
      transports: passkey.transports.filter(isTransport),
    },
    expectedChallenge: challenge,
    expectedOrigin: [...rp.origins],
    expectedRPID: rp.id,
    // `preferred` rather than `required`: third-party passkey providers (e.g.
    // 1Password on iOS when unlocked) and clamshell Macs can return UV=0 even
    // after authenticating the user to the vault; possession + challenge +
    // origin + RP ID + UP still hold.
    requireUserVerification: false,
    response,
  });
  if (!verification.verified) {
    throw new Error('Passkey signature not verified');
  }
  return verification.authenticationInfo.newCounter;
}

/**
 * Passkey sign-in for the sign-in pages and the app: request options with
 * a single-use challenge (no account named: passkeys are discoverable), and
 * the check of what comes back. Never throws: a refusal is a value, so the
 * page and the app each answer it as JSON. `challengeKey` signs the
 * challenges; an empty one would let anyone make them, so it's refused.
 */
export function createPasskeySignIn({
  accounts,
  challengeKey,
  rp,
}: Readonly<{
  accounts: PasskeyAccounts;
  challengeKey: string;
  rp: PasskeyRelyingParty;
}>) {
  if (!challengeKey) {
    throw new Error('Passkey sign-in needs a challenge key');
  }
  return {
    options() {
      return generateAuthenticationOptions({
        challenge: signedChallengeBytes(challengeKey),
        rpID: rp.id,
        timeout: PASSKEY_CHALLENGE_TTL * 1000,
        userVerification: 'preferred',
      });
    },
    rp,

    /**
     * `source`: the network the answer came from (`sendSourceFor`), whose
     * tries are capped; none for the app's, which reaches the issuer
     * through OpenAuth's token path without its request
     */
    async verify(
      storage: StorageAdapter,
      posted: unknown,
      source?: string,
    ): Promise<PasskeyResult> {
      const response = readAssertion(posted);
      if (!response) {
        return refuse('Not a passkey answer', { error: 'invalid_request' });
      }
      const challenge = signedChallenge(response.response.clientDataJSON);
      // Checked before any read or write: a forged answer costs nothing
      if (!challenge || !isOurLiveChallenge(challengeKey, challenge)) {
        return refuse('The passkey request expired: try again');
      }
      try {
        if (!(await takeSourceTry(storage, source))) {
          return refuse('Too many passkey sign-ins from this network', {
            error: 'temporarily_unavailable',
          });
        }
        if (!(await claimChallenge(storage, challenge))) {
          return refuse('The passkey request expired: try again');
        }
        const found = await accounts.find(response.id);
        if (!found) {
          return refuse('That passkey isn’t on any account', { unknown: true });
        }
        const { passkey, userId } = found;
        const handle = response.response.userHandle;
        if (handle && handle !== Buffer.from(userId).toString('base64url')) {
          return refuse('That passkey belongs to another account');
        }
        let counter: number;
        try {
          counter = await checkPasskeyAssertion({
            challenge,
            id: response.id,
            passkey,
            response,
            rp,
          });
        } catch (error) {
          console.warn('Passkey sign-in refused', error);
          return refuse('That passkey didn’t check out');
        }
        const recorded = await accounts.recordUse(userId, response.id, {
          at: new Date().toISOString(),
          from: passkey.counter,
          to: counter,
        });
        if (!recorded) {
          return refuse('That passkey was just used: try again');
        }
        const user = await accounts.findUser(userId);
        return user ? { ok: true, user } : refuse('That account is gone');
      } catch (error) {
        console.error('Passkey sign-in unavailable', error);
        return refuse('Passkey sign-in is unavailable, try again', {
          error: 'temporarily_unavailable',
        });
      }
    },
  };
}

export type PasskeySignIn = ReturnType<typeof createPasskeySignIn>;
