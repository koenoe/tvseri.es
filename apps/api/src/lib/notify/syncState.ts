import { type ConnectionSummary, isManualSync } from '@tvseri.es/schemas';

import type { SyncState } from './plan';

/** Stopped until the member does something: a service's own trouble isn't */
const stoppedReason = ({
  service,
  status,
  sync,
}: ConnectionSummary): SyncState['stopped'] => {
  // Signed out after every run, by design
  if (isManualSync(service)) {
    return null;
  }
  if (status === 'signed-out') {
    return 'signed-out';
  }
  return sync?.state === 'failed' && sync.error === 'profile-changed'
    ? 'profile-changed'
    : null;
};

export const syncStateOf = (connection: ConnectionSummary): SyncState => ({
  lastSyncedAt: connection.lastSyncedAt,
  service: connection.service,
  stopped: stoppedReason(connection),
});
