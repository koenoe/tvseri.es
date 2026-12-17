import {
  type AppWelcomeHistory,
  ConnectionSummaryListSchema,
} from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadConnectionStatusOrNull } from '@/lib/connections/loadStatuses';
import { readSetup } from '@/lib/welcome/account';
import { loadBroughtIn } from '@/lib/welcome/broughtIn';
import { historySettled } from '@/lib/welcome/setup';

import { appRoute } from '../../_lib/appRoute';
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
  const [user, { connections }, plex, setup] = await Promise.all([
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
  const statuses = await Promise.all(
    welcomeOrder(picked)
      .filter((service) => linked.has(service))
      .map((service) => loadConnectionStatusOrNull(accessToken, service)),
  );
  return welcomeHistoryAnswer({
    broughtIn: await loadBroughtIn(statuses),
    done: setup ? historySettled(setup) : false,
    picked,
    plex,
    role: user?.role,
    summaries: connections,
  });
});
