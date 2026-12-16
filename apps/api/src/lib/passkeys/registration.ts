import {
  type AuthenticatorTransport,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type { PasskeyRegistrationResponse, User } from '@tvseri.es/schemas';
import {
  PASSKEY_ALGORITHMS,
  PASSKEY_CHALLENGE_TTL,
  PASSKEY_RP_NAME,
  type StoredPasskey,
} from '@tvseri.es/utils/passkeys';

import { PasskeyRefused } from './errors';
import type { RelyingParty } from './relyingParty';

const TRANSPORTS: ReadonlySet<string> = new Set<AuthenticatorTransport>([
  'ble',
  'hybrid',
  'internal',
  'nfc',
  'usb',
]);

const isTransport = (value: string): value is AuthenticatorTransport =>
  TRANSPORTS.has(value);

/**
 * WebAuthn's creation options for one account: a discoverable passkey (the
 * sign-in pages ask without an address). User verification is preferred,
 * not required: some providers (1Password on iOS, a clamshell Mac) answer
 * UV=0 after unlocking, so the check below accepts it, as sign-in does
 * (`apps/auth`'s `checkPasskeyAssertion`). The user handle is the account
 * id (a ULID, no personal data); the address names the account in the
 * passkey manager. The account's passkeys are excluded, so a device that
 * has one says so.
 */
export function passkeyCreationOptions({
  existing,
  rp,
  user,
}: Readonly<{
  existing: ReadonlyMap<string, StoredPasskey>;
  rp: RelyingParty;
  user: Pick<User, 'email' | 'id' | 'name' | 'username'>;
}>) {
  return generateRegistrationOptions({
    attestationType: 'none',
    authenticatorSelection: {
      residentKey: 'required',
      userVerification: 'preferred',
    },
    excludeCredentials: [...existing].map(([id, passkey]) => ({
      id,
      transports: passkey.transports.filter(isTransport),
    })),
    rpID: rp.id,
    rpName: PASSKEY_RP_NAME,
    supportedAlgorithmIDs: [...PASSKEY_ALGORITHMS],
    timeout: PASSKEY_CHALLENGE_TTL * 1000,
    userDisplayName: user.name || user.username,
    userID: new TextEncoder().encode(user.id),
    userName: user.email ?? user.username,
  });
}

/** The response as SimpleWebAuthn types it, from our schema's checked shape */
const toRegistrationJson = (
  response: PasskeyRegistrationResponse,
): RegistrationResponseJSON => ({
  clientExtensionResults: response.clientExtensionResults,
  id: response.id,
  rawId: response.rawId,
  response: {
    attestationObject: response.response.attestationObject,
    clientDataJSON: response.response.clientDataJSON,
    transports: response.response.transports?.filter(isTransport),
  },
  type: response.type,
});

export type CheckedPasskey = Omit<StoredPasskey, 'createdAt' | 'name'> &
  Readonly<{ id: string }>;

/**
 * Checks a new passkey against the challenge this account was given: its
 * origin and RP ID, user presence and verification, and its key. Throws
 * `PasskeyRefused` when any of it doesn't hold.
 */
export async function checkPasskeyRegistration({
  challenge,
  response,
  rp,
}: Readonly<{
  challenge: string;
  response: PasskeyRegistrationResponse;
  rp: RelyingParty;
}>): Promise<CheckedPasskey> {
  let verification: Awaited<ReturnType<typeof verifyRegistrationResponse>>;
  try {
    verification = await verifyRegistrationResponse({
      expectedChallenge: challenge,
      expectedOrigin: [...rp.origins],
      expectedRPID: rp.id,
      requireUserVerification: false,
      response: toRegistrationJson(response),
      supportedAlgorithmIDs: [...PASSKEY_ALGORITHMS],
    });
  } catch (error) {
    // The detail (which check failed) is for the log; the answer is one code
    console.warn('Passkey add refused', error);
    throw new PasskeyRefused('PasskeyNotVerified');
  }
  if (!verification.verified) {
    throw new PasskeyRefused('PasskeyNotVerified');
  }
  const { credential, credentialBackedUp, credentialDeviceType } =
    verification.registrationInfo;
  return {
    backedUp: credentialBackedUp,
    counter: credential.counter,
    deviceType: credentialDeviceType,
    id: credential.id,
    publicKey: credential.publicKey,
    transports: credential.transports ?? [],
  };
}
