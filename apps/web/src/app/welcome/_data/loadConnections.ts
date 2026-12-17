import 'server-only';

import {
  CONNECTION_SERVICES,
  type ConnectionService,
  isManualSync,
} from '@tvseri.es/schemas';

import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadConnectionStatusOrNull } from '@/lib/connections/loadStatuses';
import { loadWebPass } from '@/lib/connections/loadWebPass';
import { webCardOf } from '@/lib/connections/passCard';
import { loadPlexReads, plexCardAnswer } from '@/lib/connections/plexPass';
import { toCardStatus } from '@/lib/connections/serviceCard';
import { loadBroughtIn } from '@/lib/welcome/broughtIn';
import { historyFoot } from '@/lib/welcome/historyFoot';

import type { WelcomeConnection, WelcomeConnections } from '../_lib/types';

/**
 * Loads the member's Plex status and the syncable streaming services' links
 * (every browser: the step's foot reads them), plus their passes
 * (`loadWebPass`, as Connected apps reads them) and recently brought-in
 * series on desktop Chromium.
 * A service whose status didn't answer is a row, as before a link.
 * Manual-sync services (Disney+) stay out of Welcome, matching `serviceOrder`'s
 * `manual: false`.
 */
export async function loadWelcomeConnections(
  accessToken: string,
  role: string | undefined,
  options: Readonly<{ includeServices?: boolean }> = {},
): Promise<WelcomeConnections> {
  const includeServices = options.includeServices ?? true;
  const syncable = CONNECTION_SERVICES.filter(
    (service) => !isManualSync(service),
  );
  const [plexStatus, entries] = await Promise.all([
    loadPlexStatus(accessToken),
    Promise.all(
      syncable.map(async (service) => {
        const loaded = await loadConnectionStatusOrNull(accessToken, service);
        if (!includeServices) {
          // No passes off Chromium, but the foot still reads their state
          return { card: webCardOf(service, loaded, role, null), loaded: null };
        }
        // A pass whose reads failed is a row, as a status that didn't answer
        const card = await loadWebPass(service, loaded, role).catch(() =>
          loadWebPass(service, null, role),
        );
        return { card, loaded: card.state === 'none' ? null : loaded };
      }),
    ),
  ]);
  const services: Partial<Record<ConnectionService, WelcomeConnection>> =
    includeServices
      ? Object.fromEntries(
          entries.map(({ card, loaded }) => [
            card.id,
            { card, status: loaded ? toCardStatus(loaded) : null },
          ]),
        )
      : {};
  // Plex's reads (its last scrobble, its week) failing leave its pass plain
  const [broughtIn, plexReads] = await Promise.all([
    includeServices
      ? loadBroughtIn(entries.map(({ loaded }) => loaded)).catch(() => [])
      : [],
    loadPlexReads(plexStatus).catch(() => null),
  ]);
  return {
    broughtIn,
    foot: historyFoot(
      entries.map(({ card }) => card),
      plexStatus?.connected ?? false,
    ),
    plex: plexStatus
      ? {
          card: plexCardAnswer(plexStatus, plexReads),
          createdAt: plexStatus.connected ? plexStatus.createdAt : null,
          lastReceivedAt: plexStatus.connected
            ? plexStatus.lastReceivedAt
            : null,
        }
      : null,
    services,
  };
}
