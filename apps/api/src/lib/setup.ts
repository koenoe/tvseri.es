import type { SetupStatus, User } from '@tvseri.es/schemas';
import { type SetupFacts, setupStatusOf } from '@tvseri.es/utils';
import { hasLinkedService } from '@/lib/db/connections/linked';
import { hasListItems } from '@/lib/db/list';
import { findWebhookTokenByUserAndType } from '@/lib/db/webhooks';

/** For a status that hides: nobody draws its parts */
const UNREAD: SetupFacts = {
  connected: false,
  watched: false,
  watching: false,
};

/**
 * Finish setting up, by `setupStatusOf`'s rule (owner decision 15 Dec 2026),
 * read cheapest first: Skip & finish reads nothing, a connection (a sync or
 * Plex) one Query each, and only a member with neither the four lists.
 * Watching and watched follow the lists `listSync` keeps: Up to date counts
 * for both (the series is followed and seen to its latest episode).
 */
export const getSetupStatus = async (user: User): Promise<SetupStatus> => {
  if (user.welcomeDismissedAt !== undefined) {
    return setupStatusOf(user, UNREAD);
  }
  const [linked, plex] = await Promise.all([
    hasLinkedService(user.id),
    findWebhookTokenByUserAndType({ type: 'plex', userId: user.id }),
  ]);
  if (linked || plex) {
    return setupStatusOf(user, { ...UNREAD, connected: true });
  }
  const [inProgress, watchlist, upToDate, finished] = await Promise.all([
    hasListItems(user.id, 'IN_PROGRESS'),
    hasListItems(user.id, 'WATCHLIST'),
    hasListItems(user.id, 'UP_TO_DATE'),
    hasListItems(user.id, 'WATCHED'),
  ]);
  return setupStatusOf(user, {
    connected: false,
    watched: finished || upToDate,
    watching: inProgress || watchlist || upToDate,
  });
};
