import {
  CONNECTION_SERVICES,
  SETUP_PARTS,
  type SetupStatus,
  type User,
} from '@tvseri.es/schemas';
import { DAY_MS } from '@tvseri.es/utils';
import { getConnection } from '@/lib/db/connections';
import { hasListItems } from '@/lib/db/list';
import { findWebhookTokenByUserAndType } from '@/lib/db/webhooks';

/** Finish setting up stays this long after sign-up, done or not */
const SHOWN_AFTER_SIGNUP_MS = 30 * DAY_MS;

const hasConnection = async (userId: string) =>
  (
    await Promise.all(
      CONNECTION_SERVICES.map((service) => getConnection(userId, service)),
    )
  ).some(Boolean);

/** A history that keeps itself: Plex, an import, or a connected service */
const hasHistory = async (user: User) => {
  if (user.lastImport && !user.lastImport.undoneAt) {
    return true;
  }
  const plex = await findWebhookTokenByUserAndType({
    type: 'plex',
    userId: user.id,
  });
  return Boolean(plex) || hasConnection(user.id);
};

/**
 * The setup's parts come from what the member already has, so nothing is
 * stored per part but the username's stamp. Watching and watched follow the
 * lists `listSync` keeps: Up to date counts for both (the series is followed
 * and seen to its latest episode).
 */
export const getSetupStatus = async (
  user: User,
  now: number,
): Promise<SetupStatus> => {
  const [inProgress, watchlist, upToDate, finished, history] =
    await Promise.all([
      hasListItems(user.id, 'IN_PROGRESS'),
      hasListItems(user.id, 'WATCHLIST'),
      hasListItems(user.id, 'UP_TO_DATE'),
      hasListItems(user.id, 'WATCHED'),
      hasHistory(user),
    ]);
  const parts = {
    history,
    services: (user.watchProviders?.length ?? 0) > 0,
    username: user.usernameChosenAt !== undefined,
    watched: finished || upToDate,
    watching: inProgress || watchlist || upToDate,
  };
  const doneCount = SETUP_PARTS.filter((part) => parts[part]).length;
  return {
    doneCount,
    hidden:
      doneCount === SETUP_PARTS.length ||
      now - Date.parse(user.createdAt) > SHOWN_AFTER_SIGNUP_MS,
    parts,
    welcomeSeen: user.welcomeSeenAt !== undefined,
  };
};
