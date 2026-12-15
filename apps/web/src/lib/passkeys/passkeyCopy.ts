import type { AppPasskeyWords } from '@tvseri.es/schemas';
import { PASSKEY_LIMIT } from '@tvseri.es/utils/passkeys';

import type { PasskeyError } from '@/lib/account/passkeys';

/**
 * The words of Settings' Passkeys and of the offer after sign-up. Server-safe
 * (`serverSafe.test.ts`), so the section, the offer and the app's answers
 * (`passkeysAnswer`'s `words`) share them.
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

/** The card's title, which also names its list */
export const PASSKEYS_TITLE = 'Your passkeys';

/** Add a passkey's row: its title (the button's name) and its button */
export const PASSKEY_ADD = { action: 'Add', title: 'Add a passkey' } as const;

/** A passkey's own actions, their names carrying the passkey's */
export const PASSKEY_ACTIONS = {
  remove: 'Remove',
  removeLabel: (name: string) => `Remove ${name}`,
  rename: 'Rename',
  renameLabel: (name: string) => `Rename ${name}`,
} as const;

/** Rename's field */
export const PASSKEY_NAME_LABEL = 'Name';

/**
 * A passkey's dates, "Added Nov 3 · Last used yesterday": the words before
 * each day (the days are the viewer's own, worded where they're shown)
 */
export const PASSKEY_DATES = {
  added: 'Added',
  lastUsed: 'Last used',
  unused: 'Not used yet',
} as const;

/** Remove's confirm */
export const PASSKEY_REMOVE = {
  confirm: 'Remove passkey',
  message:
    'You won’t be able to sign in with it any more. Your device keeps it until you delete it there too.',
  title: (name: string | null) =>
    name === null ? 'Remove passkey?' : `Remove ${name}?`,
} as const;

/** Not now on the offer after sign-up */
export const PASSKEY_NOT_NOW = 'Not now';

/** The offer on Home for a new account (`PasskeyOffer`) */
export const PASSKEY_OFFER = {
  added: 'Passkey added. You’ll find it in Settings.',
  body: 'Next time, sign in with your face, fingerprint or screen lock instead of an email code.',
  dismissed: 'Hidden. You can add a passkey in Settings any time.',
  title: PASSKEY_ADD.title,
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

/** `reauth-required`'s line, beside the failed add */
const PASSKEY_REAUTH_LINE =
  'For your security, adding a passkey needs a recent sign-in.';

/** The link beside `reauth-required`'s line: a fresh sign-in, then back */
export const PASSKEY_REAUTH_ACTION = 'Sign in again';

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
    case 'reauth-required':
      return PASSKEY_REAUTH_LINE;
    case 'outdated':
      return 'tvseri.es has been updated. Reload to try again.';
    case 'invalid':
    case 'failed':
      return `Couldn’t ${VERB[step]} the passkey. Try again.`;
  }
}

/**
 * The app's Passkeys page in the web's words (`AppPasskeysSchema`'s
 * `words`): the static ones only, the app words the days
 */
export const APP_PASSKEY_WORDS: AppPasskeyWords = {
  add: {
    action: PASSKEY_ADD.action,
    limit: PASSKEY_LIMIT_LINE,
    line: PASSKEY_ADD_LINE,
    title: PASSKEY_ADD.title,
  },
  dates: PASSKEY_DATES,
  done: PASSKEY_DONE,
  empty: PASSKEYS_EMPTY,
  errors: {
    addFailed: passkeyErrorText('add', 'failed'),
    alreadyAdded: passkeyErrorText('add', 'already-added'),
    gone: passkeyErrorText('remove', 'not-found'),
    notVerified: passkeyErrorText('add', 'not-verified'),
    reauth: passkeyErrorText('add', 'reauth-required'),
    removeFailed: passkeyErrorText('remove', 'failed'),
    renameFailed: passkeyErrorText('rename', 'failed'),
  },
  lede: PASSKEYS_LEDE,
  reauthAction: PASSKEY_REAUTH_ACTION,
  remove: { confirm: PASSKEY_REMOVE.confirm, message: PASSKEY_REMOVE.message },
};
