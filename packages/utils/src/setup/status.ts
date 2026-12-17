import {
  type LibraryShelf,
  SETUP_PARTS,
  type SetupStatus,
  type User,
} from '@tvseri.es/schemas';

import { shelfPart } from './shelfPart';

/** Untouched generated handles follow `<adj>-<noun>-<1..999>` (`generateUsername`) */
const GENERATED_USERNAME = /^[a-z]+-[a-z]+-[1-9]\d{0,2}$/;

/**
 * Renames have stamped `usernameChosenAt` since the deploy that finished at
 * 21:49 UTC on 13 Dec 2026; this is the midnight after it. Later is safe (a
 * rename after the deploy stamps), earlier would strand a rename made just
 * before it.
 */
const USERNAME_STAMPED_SINCE = Date.parse('2026-12-14T00:00:00.000Z');

type SetupUser = Readonly<
  Pick<User, 'createdAt' | 'username'> &
    Partial<
      Pick<
        User,
        | 'appConnectedAt'
        | 'usernameChosenAt'
        | 'watchProviders'
        | 'welcomeDismissedAt'
        | 'welcomeSeenAt'
      >
    >
>;

/**
 * Kept or changed. An account from before renames were stamped counts as
 * having chosen when its handle isn't a generated one: only a rename gave it
 * one. Read from fixed facts only, so it never turns back to not done.
 */
const hasChosenUsername = (user: SetupUser): boolean =>
  user.usernameChosenAt !== undefined ||
  (Date.parse(user.createdAt) < USERNAME_STAMPED_SINCE &&
    !GENERATED_USERNAME.test(user.username));

/** What the caller read about the member; false for what it didn't read */
export type SetupFacts = Readonly<{
  /** A streaming service or Plex connected now: an import doesn't count */
  connected: boolean;
  /** The shelves that hold a series; the watching and watched parts follow `shelfPart` */
  shelves: Iterable<LibraryShelf>;
}>;

/**
 * Finish setting up, the one rule for the API and its stub (owner decision
 * 15 Dec 2026): shown to every member without a connected app, whatever the
 * account's age, until they connect one (a sync or Plex) or close its card
 * (`welcomeDismissedAt`). Both are for good: the first connection is stamped
 * (`appConnectedAt`), so a disconnect doesn't bring the card back (owner
 * rule 16 Dec 2026). A hidden status is drawn nowhere, so a caller may leave
 * out the reads it would take.
 */
export const setupStatusOf = (
  user: SetupUser,
  facts: SetupFacts,
): SetupStatus => {
  const connected = facts.connected || user.appConnectedAt !== undefined;
  const filled = new Set([...facts.shelves].map(shelfPart));
  const parts = {
    history: connected,
    services: (user.watchProviders?.length ?? 0) > 0,
    username: hasChosenUsername(user),
    watched: filled.has('watched'),
    watching: filled.has('watching'),
  };
  return {
    doneCount: SETUP_PARTS.filter((part) => parts[part]).length,
    hidden: connected || user.welcomeDismissedAt !== undefined,
    parts,
    welcomeSeen: user.welcomeSeenAt !== undefined,
  };
};
