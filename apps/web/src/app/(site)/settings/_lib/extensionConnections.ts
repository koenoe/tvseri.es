import {
  CONNECTION_SERVICES,
  type ConnectionService,
  isManualSync,
} from '@tvseri.es/schemas';

import type { ServiceStatuses } from '@/lib/connections/connectedAppsLine';
import { firstSyncWords } from '@/lib/connections/passWords';
import {
  type StatusFacts,
  serviceStateFrom,
} from '@/lib/connections/serviceState';
import { SIGNED_OUT_STATUS } from '@/lib/connections/services/copy';
import { isSyncing, syncStopped } from '@/lib/connections/syncState';

/**
 * One service as the extension shows it (`GET /settings/connections`): linked,
 * with its line in Your services' words; not linked; or null when its
 * status didn't load, so the extension keeps what it knew rather than guess
 */
export type ExtensionConnection =
  | null
  | Readonly<{ linked: false }>
  | Readonly<{
      linked: true;
      /** The line reads as a warning: something for the member to fix */
      problem: boolean;
      profile: string | null;
      words: string;
    }>;

export type ExtensionConnections = Readonly<{
  services: Readonly<Record<ConnectionService, ExtensionConnection>>;
}>;

/**
 * A linked service in the popup's words: the key words first, whole without
 * a moment, as the popup has no clock of the site's to word one with
 */
function linkedWords(
  service: ConnectionService,
  status: StatusFacts,
): Readonly<{ problem: boolean; words: string }> {
  if (status.status === 'signed-out') {
    return { problem: true, words: SIGNED_OUT_STATUS };
  }
  if (syncStopped(status.sync)) {
    return { problem: true, words: 'Sync stopped' };
  }
  if (status.lastSyncedAt === null && isSyncing(status.sync)) {
    return { problem: false, words: firstSyncWords(status.sync) };
  }
  // A manual-sync service syncs only at Sync now: never Syncing
  if (isManualSync(service)) {
    return {
      problem: false,
      words:
        status.lastSyncedAt === null
          ? 'Never synced · manual sync'
          : 'Synced · manual sync',
    };
  }
  if (serviceStateFrom(status, false, 'present') === 'wait') {
    return { problem: false, words: firstSyncWords(status.sync) };
  }
  const { profileName } = status;
  return {
    problem: false,
    words: profileName ? `Syncing · ${profileName}` : 'Syncing',
  };
}

/**
 * The signed-in member's services for the extension's popup and toolbar
 * icon, worded once, here, from the statuses the passes read
 */
export function extensionConnections(
  statuses: ServiceStatuses,
): ExtensionConnections {
  const services = Object.fromEntries(
    CONNECTION_SERVICES.map((service): [string, ExtensionConnection] => {
      const status = statuses[service];
      if (!status) {
        return [service, null];
      }
      if (!status.connected) {
        return [service, { linked: false }];
      }
      return [
        service,
        {
          linked: true,
          ...linkedWords(service, status),
          profile: status.profileName ?? null,
        },
      ];
    }),
  ) as ExtensionConnections['services'];
  return { services };
}
