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

/**
 * Untouched generated handles follow `<adj>-<noun>-<1..999>` (`generateUsername`).
 * Existing members from before `usernameChosenAt` who already picked their own
 * handle count as having chosen a username without being asked again.
 */
const GENERATED_USERNAME = /^[a-z]+-[a-z]+-[1-9]\d{0,2}$/;
const ESTABLISHED_ACCOUNT_MS = 30 * DAY_MS;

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
 *
 * Finish setting up stays open for every member without connected apps (no
 * 30-day cutoff) until all 5 parts are done or the member dismisses it;
 * pre-welcome accounts that already have a connected app/import stay hidden.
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
  const established = now - Date.parse(user.createdAt) > ESTABLISHED_ACCOUNT_MS;
  const parts = {
    history,
    services: (user.watchProviders?.length ?? 0) > 0,
    username:
      user.usernameChosenAt !== undefined ||
      (established &&
        user.welcomeSeenAt === undefined &&
        !GENERATED_USERNAME.test(user.username)),
    watched: finished || upToDate,
    watching: inProgress || watchlist || upToDate,
  };
  const doneCount = SETUP_PARTS.filter((part) => parts[part]).length;
  return {
    doneCount,
    hidden:
      user.welcomeDismissedAt !== undefined ||
      doneCount === SETUP_PARTS.length ||
      (history && user.welcomeSeenAt === undefined),
    parts,
    welcomeSeen: user.welcomeSeenAt !== undefined,
  };
};
