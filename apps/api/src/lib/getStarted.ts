import {
  CONNECTION_SERVICES,
  type GetStartedStatus,
  type User,
} from '@tvseri.es/schemas';
import { DAY_MS } from '@tvseri.es/utils';
import { getConnection } from '@/lib/db/connections';
import { hasListItems } from '@/lib/db/list';
import { markGetStartedDone } from '@/lib/db/user';
import { findWebhookTokenByUserAndType } from '@/lib/db/webhooks';

/** The card stays this long after all steps are done ("All set") */
const SHOWN_AFTER_DONE_MS = 3 * DAY_MS;
/** ...and never longer than this after sign-up */
const SHOWN_AFTER_SIGNUP_MS = 30 * DAY_MS;

const hasConnection = async (userId: string) =>
  (
    await Promise.all(
      CONNECTION_SERVICES.map((service) => getConnection(userId, service)),
    )
  ).some(Boolean);

/**
 * The Get started card: three steps derived from what the user
 * already has, so nothing is stored per step. The first time all three are
 * done the time is stamped on the user (`getStartedDoneAt`).
 */
export const getGetStartedStatus = async (
  user: User,
  now: number,
): Promise<GetStartedStatus> => {
  // "Seen it" places a series by the caught-up rule: either list counts
  const [finished, upToDate, plexToken] = await Promise.all([
    hasListItems(user.id, 'WATCHED'),
    hasListItems(user.id, 'UP_TO_DATE'),
    findWebhookTokenByUserAndType({ type: 'plex', userId: user.id }),
  ]);

  const steps = {
    alreadySeen: finished || upToDate,
    // a history that keeps itself: Plex, an import, or a connected service
    // (read only when the others haven't already counted)
    history:
      Boolean(plexToken) ||
      Boolean(user.lastImport && !user.lastImport.undoneAt) ||
      (await hasConnection(user.id)),
    services: (user.watchProviders?.length ?? 0) > 0,
  };
  const doneCount = Object.values(steps).filter(Boolean).length;

  let doneAt = user.getStartedDoneAt ?? null;
  if (doneAt === null && doneCount === 3) {
    doneAt = (await markGetStartedDone(user.id, now)) ?? now;
  }

  const hidden =
    (doneAt !== null && now - doneAt > SHOWN_AFTER_DONE_MS) ||
    now - Date.parse(user.createdAt) > SHOWN_AFTER_SIGNUP_MS;

  return { doneAt, doneCount, hidden, steps };
};
