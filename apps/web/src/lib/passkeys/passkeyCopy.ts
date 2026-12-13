import { PASSKEY_LIMIT } from '@tvseri.es/utils/passkeys';

import type { PasskeyError } from '@/lib/account/passkeys';

/**
 * The words of Settings' Passkeys and of the offer after sign-up. Server-safe
 * (`serverSafe.test.ts`), so the section and the offer share them.
 */

export const PASSKEYS_LEDE =
  'Sign in with your face, fingerprint or screen lock instead of an email code.';

/** Settings' nav line: static, so the nav reads nothing more for it */
export const PASSKEYS_NAV_LINE = 'Sign in without a code';

export const PASSKEY_LIMIT_LINE = `You have ${PASSKEY_LIMIT} passkeys, the most an account can have. Remove one to add another.`;

export const PASSKEY_UNSUPPORTED_LINE =
  'This browser can’t make passkeys. Add one on your phone or computer.';

export const PASSKEYS_EMPTY = {
  body: 'Add one on each phone or computer you sign in on.',
  title: 'No passkeys yet',
} as const;

/** Add a passkey's line while the browser can make one */
export const PASSKEY_ADD_LINE =
  'Uses this device’s face, fingerprint or screen lock.';

/** The offer on Home for a new account (`PasskeyOffer`) */
export const PASSKEY_OFFER = {
  added: 'Passkey added. You’ll find it in Settings.',
  body: 'Next time, sign in with your face, fingerprint or screen lock instead of an email code.',
  dismissed: 'Hidden. You can add a passkey in Settings any time.',
  title: 'Add a passkey',
} as const;

type PasskeyStep = 'add' | 'rename' | 'remove';

const VERB: Readonly<Record<PasskeyStep, string>> = {
  add: 'add',
  remove: 'remove',
  rename: 'rename',
};

/** The toast once a step is done */
export const PASSKEY_DONE: Readonly<Record<PasskeyStep, string>> = {
  add: 'Passkey added',
  remove: 'Passkey removed',
  rename: 'Passkey renamed',
};

/** The line beside the action that failed (a cancel says nothing) */
export function passkeyErrorText(
  step: PasskeyStep,
  error: PasskeyError,
): string {
  switch (error) {
    case 'already-added':
      return 'This device already has a passkey for your account.';
    case 'limit':
      return PASSKEY_LIMIT_LINE;
    case 'not-verified':
      return 'That passkey couldn’t be checked. Try adding it again.';
    case 'not-found':
      return 'That passkey was already removed.';
    case 'unauthenticated':
      return 'You’re signed out. Sign in again to change your passkeys.';
    case 'outdated':
      return 'tvseri.es has been updated. Reload to try again.';
    case 'invalid':
    case 'failed':
      return `Couldn’t ${VERB[step]} the passkey. Try again.`;
  }
}
