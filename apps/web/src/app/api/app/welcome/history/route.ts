import {
  type AppWelcomeHistory,
  ConnectionSummaryListSchema,
} from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { readSetup } from '@/lib/welcome/account';
import { loadBroughtIn } from '@/lib/welcome/broughtIn';
import { historySettled } from '@/lib/welcome/setup';

import { appRoute } from '../../_lib/appRoute';
import { loadLinkedReads } from '../../_lib/settings/passReads';
import { loadPlexReads } from '../../_lib/settings/plexAnswer';
import {
  welcomeHistoryAnswer,
  welcomeOrder,
} from '../../_lib/settings/welcomeHistoryAnswer';

/**
 * `GET /api/app/welcome/history`: the welcome's connect step, its own read
 * apart from the welcome's: read when the step shows, so the services are
 * the ones the first step saved, and again after each connect. One read of
 * the viewer's links for the cards; a linked service's own status only for
 * the series it brought in; the setup's for whether the step is done.
 */
export const GET = appRoute(async (viewer): Promise<AppWelcomeHistory> => {
  const { accessToken } = viewer;
  const [user, { connections, notThisShow }, plex, setup] = await Promise.all([
    viewer.user(),
    apiFetch('/me/connections', {
      accessToken,
      schema: ConnectionSummaryListSchema,
    }),
    loadPlexStatus(accessToken),
    // as the web's welcome: a setup that doesn't answer isn't done
    readSetup(accessToken).catch(() => null),
  ]);
  const picked = user?.watchProviders ?? [];
  const linked = new Set(connections.map((one) => one.service));
  const [{ passes, statuses }, plexReads] = await Promise.all([
    loadLinkedReads(
      accessToken,
      welcomeOrder(picked).filter((service) => linked.has(service)),
    ),
    loadPlexReads(plex),
  ]);
  return welcomeHistoryAnswer({
    broughtIn: await loadBroughtIn(statuses),
    done: setup ? historySettled(setup) : false,
    notThisShow,
    picked,
    plex,
    reads: { passes, plex: plexReads },
    role: user?.role,
    summaries: connections,
  });
});
