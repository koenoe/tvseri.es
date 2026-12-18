'use client';

import type { ConnectionService } from '@tvseri.es/schemas';
import { isManualSync } from '@tvseri.es/schemas';

import type { ServiceCardStatus } from '@/lib/connections/serviceCard';
import type { ExtensionCheck } from '@/lib/extension/extension';
import type { ManualSync } from '../ManualSyncContext';
import type usePairing from '../usePairing';
import useSyncAgainAt from '../useSyncAgainAt';

/** A manual-sync service's Sync now while linked (`ManualSync`); null for the rest */
export default function useExtensionSync(
  service: ConnectionService,
  loaded: ServiceCardStatus | null,
  extension: ExtensionCheck,
  pairing: ReturnType<typeof usePairing>,
): ManualSync | null {
  const manual = isManualSync(service);
  const againAt = useSyncAgainAt(
    manual ? (loaded?.lastSyncedAt ?? null) : null,
  );
  return manual && loaded?.connected && loaded.status === 'ok'
    ? {
        againAt,
        extension,
        pending: pairing.syncing || pairing.minting,
        sync: (since) =>
          pairing.syncNow(since, loaded.sync?.requestedAt ?? null),
      }
    : null;
}
