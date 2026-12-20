import {
  type AppWelcomeHistory,
  ConnectionSummaryListSchema,
} from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadLinkedReads } from '@/lib/connections/passReads';
import { loadPlexReads } from '@/lib/connections/plexPass';
import { readAppConfig } from '../../_lib/appConfig';
import { appRoute } from '../../_lib/appRoute';
import {
  welcomeHistoryAnswer,
  welcomeOrder,
} from '../../_lib/settings/welcomeHistoryAnswer';

/**
 * `GET /api/app/welcome/history`: the welcome's connect step, its own read
 * apart from the welcome's: read when the step shows, so the services are
 * the ones the first step saved, and again after each connect. One read of
 * the viewer's links for the cards, and a linked pass's own reads.
 */
export const GET = appRoute(async (viewer): Promise<AppWelcomeHistory> => {
  const { accessToken } = viewer;
  const [config, user, { connections, notThisShow }, plex] = await Promise.all([
    readAppConfig(),
    viewer.user(),
    apiFetch('/me/connections', {
      accessToken,
      schema: ConnectionSummaryListSchema,
    }),
    loadPlexStatus(accessToken),
  ]);
  const picked = user?.watchProviders ?? [];
  const linked = new Set(connections.map((one) => one.service));
  const [{ passes }, plexReads] = await Promise.all([
    loadLinkedReads(
      accessToken,
      welcomeOrder(picked).filter((service) => linked.has(service)),
    ),
    loadPlexReads(plex),
  ]);
  return welcomeHistoryAnswer({
    closed: config.connections.closed,
    notThisShow,
    picked,
    plex,
    reads: { passes, plex: plexReads },
    role: user?.role,
    summaries: connections,
  });
});
