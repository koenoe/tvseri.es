import type {
  AddPasskey,
  AppAddPasskeyInput,
  AppPasskeyCreation,
  AppPasskeys,
  PasskeyCreationOptions,
  Passkeys,
} from '@tvseri.es/schemas';

import type { PasskeyError } from '@/lib/account/passkeys';
import { APP_PASSKEY_WORDS } from '@/lib/passkeys/passkeyCopy';

import { appError } from '../appRoute';

/**
 * Settings' passkeys for the app, over the web's calls
 * (`lib/account/passkeys`): the API's answers trimmed to the strict
 * contract, and the app's registration as the browser's JSON.
 */

/** The list as the contract has it: only its own keys, and the web's words */
export const passkeysAnswer = ({
  canAdd,
  offer,
  passkeys,
}: Passkeys): AppPasskeys => ({
  canAdd,
  offer,
  passkeys: passkeys.map(({ createdAt, id, lastUsedAt, name }) => ({
    createdAt,
    id,
    lastUsedAt,
    name,
  })),
  words: APP_PASSKEY_WORDS,
});

/**
 * What the platform provider needs from WebAuthn's options; null without a
 * relying party (the provider can't make a passkey without one)
 */
export const passkeyCreationAnswer = (
  options: PasskeyCreationOptions,
): AppPasskeyCreation | null =>
  options.rp.id
    ? {
        challenge: options.challenge,
        excludeCredentialIds: (options.excludeCredentials ?? []).map(
          ({ id }) => id,
        ),
        rpId: options.rp.id,
        userId: options.user.id,
        userName: options.user.name,
      }
    : null;

/**
 * The app's registration (`ASAuthorizationPlatformPublicKeyCredentialRegistration`)
 * as a browser sends it: a platform passkey, made on the phone and synced
 * or carried to another device by QR
 */
export const registrationOf = ({
  attestationObject,
  clientDataJSON,
  credentialId,
  name,
}: AppAddPasskeyInput): AddPasskey => ({
  name,
  response: {
    authenticatorAttachment: 'platform',
    clientExtensionResults: {},
    id: credentialId,
    rawId: credentialId,
    response: {
      attestationObject,
      clientDataJSON,
      transports: ['internal', 'hybrid'],
    },
    type: 'public-key',
  },
});

/** A refused passkey call as the app's error */
export function passkeyRefusal(error: PasskeyError): Response {
  switch (error) {
    case 'not-verified':
      return appError('PasskeyNotVerified', 400);
    case 'already-added':
      return appError('PasskeyAlreadyAdded', 409);
    case 'limit':
      return appError('PasskeyLimit', 409);
    case 'reauth-required':
      return appError('ReauthRequired', 403);
    case 'invalid':
      return appError('InvalidRequest', 400);
    case 'not-found':
      return appError('NotFound', 404);
    case 'unauthenticated':
      return appError('Unauthorized', 401);
    case 'failed':
    case 'outdated':
      return appError('Failed', 502);
  }
}
