import 'server-only';

import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';

import type { WebPassCard } from '@/components/connections/pass/ServicePass';

import { webCardOf } from './passCard';
import { loadServiceReads } from './passReads';

/**
 * A service's pass as the web draws it (`ServicePass`), in Connected apps
 * and the welcome alike: the pass's own reads while linked, the app's card
 * in the web's words (`webCardOf`), and only what the pass draws, as that
 * crosses to the browser. A status that didn't answer is a row.
 */
export async function loadWebPass(
  service: ConnectionService,
  status: ConnectionStatus | null,
  role: string | undefined,
): Promise<WebPassCard> {
  const reads = status?.connected
    ? await loadServiceReads(service, status)
    : null;
  const full = webCardOf(service, status, role, reads);
  return {
    broughtIn: full.broughtIn,
    colours: full.colours,
    connect: full.connect,
    id: full.id,
    lastWatched: full.lastWatched,
    name: full.name,
    profile: full.profile,
    reconnect: full.reconnect,
    reviewCue: full.reviewCue,
    scope: full.scope,
    state: full.state,
    status: full.status,
    sync: full.sync,
    syncNow: full.syncNow,
    week: full.week,
  };
}
