import {
  type AppPlexDetail,
  type AppPlexReply,
  UpdateWebhookSettingsSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { ViewerContext } from '@/auth/viewerContext';
import { isLive, plexLook } from '@/lib/connections/appState';
import { loadLastShow } from '@/lib/connections/lastShow';
import { loadPlexStatus, readPlexStatus } from '@/lib/connections/loadPlex';
import { plexCardPlan } from '@/lib/connections/plexCard';
import { plexStateOf } from '@/lib/connections/plexState';
import { PLEX_WORDS } from '@/lib/connections/plexWords';
import {
  createPlexUrlFor,
  disconnectPlexFor,
  updatePlexFor,
} from '@/lib/connections/writes';

import { appError, appRoute } from '../../_lib/appRoute';
import { activityAnswer } from '../../_lib/settings/connectionDetail';
import { loadPlexReads, plexCardAnswer } from '../../_lib/settings/plexAnswer';

/**
 * Plex in the app: its open card's activity, and its writes, the web's
 * `PlexCard` and Plex actions on the same cores (`writes.ts`). Each write
 * answers the card again, read after it, as the web's page refreshes.
 */

/** The card after a write; null when it couldn't be read again */
const replyFor = async ({
  accessToken,
}: Pick<ViewerContext, 'accessToken'>): Promise<AppPlexReply> => {
  const status = await loadPlexStatus(accessToken);
  return {
    plex: status && plexCardAnswer(status, await loadPlexReads(status)),
  };
};

/**
 * `GET /api/app/me/plex`: the live activity (Last scrobble, the week, the
 * latest marks) once a play arrived and while live, as the web's card
 * folds it in. The status must answer.
 */
export const GET = appRoute(async (viewer): Promise<AppPlexDetail> => {
  const status = await readPlexStatus(viewer.accessToken);
  const { spotlight } = plexCardPlan(status);
  const live =
    status.connected &&
    isLive(plexLook(plexStateOf(status), status.lastReceivedAt !== null));
  const show =
    live && spotlight
      ? await loadLastShow(spotlight.seriesId, spotlight.title)
      : null;
  return {
    activity:
      status.connected && show
        ? activityAnswer('Plex', PLEX_WORDS.activityHeading, status, show)
        : null,
  };
});

/**
 * `POST /api/app/me/plex`: Create my Plex URL, or New URL (the current one
 * stops working at once); the card's `create` or `actions.newUrl` has the
 * toast
 */
export const POST = appRoute(async (viewer): Promise<AppPlexReply> => {
  await createPlexUrlFor(viewer);
  return replyFor(viewer);
});

/**
 * `PATCH /api/app/me/plex { paused?, onlyAccountId? }`: Pause scrobbling,
 * or whose plays count (an account a play named; null: everyone). The API
 * refuses any other account (400).
 */
export const PATCH = appRoute(
  async (viewer, req): Promise<AppPlexReply | Response> => {
    const input = v.safeParse(
      UpdateWebhookSettingsSchema,
      await req.json().catch(() => null),
    );
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    await updatePlexFor(viewer, input.output);
    return replyFor(viewer);
  },
);

/** `DELETE /api/app/me/plex`: Disconnect; what was marked stays */
export const DELETE = appRoute(async (viewer): Promise<AppPlexReply> => {
  await disconnectPlexFor(viewer);
  return replyFor(viewer);
});
