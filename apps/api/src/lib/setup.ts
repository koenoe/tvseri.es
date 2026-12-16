import type { LibraryShelf, SetupStatus, User } from '@tvseri.es/schemas';
import { type SetupFacts, setupStatusOf } from '@tvseri.es/utils';
import { hasLinkedService } from '@/lib/db/connections/linked';
import { hasListItems } from '@/lib/db/list';
import { findWebhookTokenByUserAndType } from '@/lib/db/webhooks';

/** For a status that hides: nobody draws its parts */
const UNREAD: SetupFacts = { connected: false, shelves: [] };

/** The shelves the watching and watched parts read, by the list that keeps each */
const SHELF_LISTS = [
  ['watching', 'IN_PROGRESS'],
  ['watchlist', 'WATCHLIST'],
  ['up-to-date', 'UP_TO_DATE'],
  ['finished', 'WATCHED'],
] as const satisfies ReadonlyArray<readonly [LibraryShelf, string]>;

/**
 * Finish setting up, by `setupStatusOf`'s rule (owner decision 15 Dec 2026),
 * read cheapest first: Skip & finish or a stamped first connection
 * (`appConnectedAt`) reads nothing, a connection (a sync or Plex) one Query
 * each, and only a member with none of them the four lists.
 * Watching and watched follow the shelves `listSync` keeps, each series on
 * one part (`shelfPart`).
 */
export const getSetupStatus = async (user: User): Promise<SetupStatus> => {
  if (
    user.welcomeDismissedAt !== undefined ||
    user.appConnectedAt !== undefined
  ) {
    return setupStatusOf(user, UNREAD);
  }
  const [linked, plex] = await Promise.all([
    hasLinkedService(user.id),
    findWebhookTokenByUserAndType({ type: 'plex', userId: user.id }),
  ]);
  if (linked || plex) {
    return setupStatusOf(user, { ...UNREAD, connected: true });
  }
  const held = await Promise.all(
    SHELF_LISTS.map(([, listId]) => hasListItems(user.id, listId)),
  );
  return setupStatusOf(user, {
    connected: false,
    shelves: SHELF_LISTS.filter((_, index) => held[index]).map(
      ([shelf]) => shelf,
    ),
  });
};
