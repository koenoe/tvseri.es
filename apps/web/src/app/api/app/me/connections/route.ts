import {
  type AppConnectedApps,
  ConnectionSummaryListSchema,
} from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadLinkedReads } from '@/lib/connections/passReads';
import { loadPlexReads } from '@/lib/connections/plexPass';
import { readAppConfig } from '../../_lib/appConfig';
import { appRoute } from '../../_lib/appRoute';
import { connectionsAnswer } from '../../_lib/settings/connectionsAnswer';

/**
 * `GET /api/app/me/connections`: Connected apps, the web's page in one
 * answer, every service's card in its order. One read of the viewer's
 * links for the cards, then a status per linked pass only (its last
 * watched, week and arrivals), as the welcome's step reads them; nothing
 * linked, nothing more. Read when the page shows, after each of its
 * writes, and while a run is under way.
 */
export const GET = appRoute(async (viewer): Promise<AppConnectedApps> => {
  const [config, user, { connections, notThisShow }, plex] = await Promise.all([
    readAppConfig(),
    viewer.user(),
    apiFetch('/me/connections', {
      accessToken: viewer.accessToken,
      schema: ConnectionSummaryListSchema,
    }),
    // Plex's card and the Settings line: a Plex that doesn't answer is a
    // null card, never "not connected"
    loadPlexStatus(viewer.accessToken),
  ]);
  const [{ passes }, plexReads] = await Promise.all([
    loadLinkedReads(
      viewer.accessToken,
      connections.map(({ service }) => service),
    ),
    loadPlexReads(plex),
  ]);
  // No member found is no services, as Home's and the overview's answers
  // take it; a deleted account already threw AccountGone
  return connectionsAnswer(
    user?.watchProviders ?? [],
    connections,
    plex,
    user?.role,
    { passes, plex: plexReads },
    notThisShow,
    config.connections.closed,
  );
});
