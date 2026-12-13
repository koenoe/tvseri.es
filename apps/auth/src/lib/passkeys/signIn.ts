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

const CHALLENGE_KEY = 'passkey:challenge';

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

/**
 * The challenge is claimed by the one request whose remove deletes it
 * (our OpenAuth patch makes `remove` report that), so an assertion can be
 * used once, whatever its counter says: synced passkeys report 0 forever.
 */
const claimChallenge = async (
  storage: StorageAdapter,
  challenge: string,
): Promise<boolean> => {
  const key = [CHALLENGE_KEY, challenge];
  if (!(await Storage.get(storage, key))) {
    return false;
  }
  const removed: unknown = await Storage.remove(storage, key);
  return removed === true;
};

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
 * page and the app each answer it as JSON.
 */
export function createPasskeySignIn({
  accounts,
  rp,
}: Readonly<{ accounts: PasskeyAccounts; rp: PasskeyRelyingParty }>) {
  return {
    async options(storage: StorageAdapter) {
      const options = await generateAuthenticationOptions({
        rpID: rp.id,
        timeout: PASSKEY_CHALLENGE_TTL * 1000,
        userVerification: 'preferred',
      });
      await Storage.set(
        storage,
        [CHALLENGE_KEY, options.challenge],
        { at: Date.now() },
        PASSKEY_CHALLENGE_TTL,
      );
      return options;
    },
    rp,

    async verify(
      storage: StorageAdapter,
      posted: unknown,
    ): Promise<PasskeyResult> {
      const response = readAssertion(posted);
      if (!response) {
        return refuse('Not a passkey answer', { error: 'invalid_request' });
      }
      try {
        const challenge = signedChallenge(response.response.clientDataJSON);
        if (!challenge || !(await claimChallenge(storage, challenge))) {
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
