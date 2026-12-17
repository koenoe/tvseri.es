import 'server-only';

import {
  CONNECTION_SERVICES,
  type ConnectionService,
  canSyncNow,
  isManualSync,
} from '@tvseri.es/schemas';

import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadConnectionStatusOrNull } from '@/lib/connections/loadStatuses';
import { plexCardPlan } from '@/lib/connections/plexCard';
import { toCardStatus } from '@/lib/connections/serviceCard';
import { webhookUrlPrefix } from '@/lib/connections/webhookUrl';
import getBaseUrl from '@/lib/getBaseUrl';
import { loadBroughtIn } from '@/lib/welcome/broughtIn';

import type { WelcomeConnection, WelcomeConnections } from '../_lib/types';

/**
 * Loads the member's Plex status (every browser) plus syncable streaming
 * service statuses and recently brought-in series (desktop Chromium).
 * Manual-sync services (Disney+) stay out of Welcome, matching `serviceOrder`'s
 * `manual: false`.
 */
export async function loadWelcomeConnections(
  accessToken: string,
  role: string | undefined,
  options: Readonly<{ includeServices?: boolean }> = {},
): Promise<WelcomeConnections> {
  const includeServices = options.includeServices ?? true;
  const syncable = includeServices
    ? CONNECTION_SERVICES.filter((service) => !isManualSync(service))
    : [];
  const [plexStatus, entries] = await Promise.all([
    loadPlexStatus(accessToken),
    Promise.all(
      syncable.map(
        async (service) =>
          [
            service,
            await loadConnectionStatusOrNull(accessToken, service),
          ] as const,
      ),
    ),
  ]);
  const services: Partial<Record<ConnectionService, WelcomeConnection>> = {};
  for (const [service, loaded] of entries) {
    if (!loaded) {
      continue;
    }
    services[service] = {
      status: toCardStatus(loaded),
      syncNow:
        loaded.connected && canSyncNow(role, loaded.lastSyncedAt, service),
    };
  }
  const broughtIn = await loadBroughtIn(entries.map(([, loaded]) => loaded));
  return {
    broughtIn,
    plex: plexStatus ? plexCardPlan(plexStatus).panel : null,
    plexPrefix: webhookUrlPrefix(getBaseUrl(), 'plex'),
    services,
  };
}
