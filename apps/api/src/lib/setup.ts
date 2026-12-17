import {
  LIBRARY_SHELVES,
  type SetupStatus,
  type User,
} from '@tvseri.es/schemas';
import { type SetupFacts, setupStatusOf, shelfCounts } from '@tvseri.es/utils';
import { hasLinkedService } from '@/lib/db/connections/linked';
import { findWebhookTokenByUserAndType } from '@/lib/db/webhooks';
import { readLibrary } from '@/lib/library';

/** For a status that hides: nobody draws its parts */
const UNREAD: SetupFacts = { connected: false, shelves: [] };

/**
 * Finish setting up, by `setupStatusOf`'s rule (owner decision 15 Dec 2026),
 * read cheapest first: its card closed or a stamped first connection
 * (`appConnectedAt`) reads nothing, a connection (a sync or Plex) one Query
 * each, and only a member with none of them the Library. Watching and
 * watched follow its shelves, as the Library counts them (a stop is a pref,
 * not a list), each series on one part (`shelfPart`).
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
  // consistent: the welcome reads it right after the writes it counts
  const counts = shelfCounts(
    (await readLibrary(user.id, { consistent: true })).entries,
  );
  return setupStatusOf(user, {
    connected: false,
    shelves: LIBRARY_SHELVES.filter((shelf) => (counts[shelf] ?? 0) > 0),
  });
};
