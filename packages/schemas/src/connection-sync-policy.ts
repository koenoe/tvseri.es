import type { ConnectionService } from './connection-service';

/**
 * Services the server can't renew a session for (Disney+'s token service
 * refuses every data-centre address): synced only when the member presses
 * Sync now, which has the extension renew the sign-in in their browser and
 * hand over an access token that lasts a few hours. No nightly run. The one
 * place the API, the web and (by a drift test) the extension read this.
 */
export const MANUAL_SYNC_SERVICES: ReadonlyArray<ConnectionService> = [
  'disney',
];

export const isManualSync = (service: ConnectionService): boolean =>
  MANUAL_SYNC_SERVICES.includes(service);

/**
 * Who may press Sync now: anyone until the first sync has finished (to see the
 * connection work), admins always. Nightly syncs cover the rest; a manual
 * service has none, so anyone may sync it at any time.
 */
export const canSyncNow = (
  role: string | undefined,
  lastSyncedAt: number | null,
  service: ConnectionService,
): boolean =>
  isManualSync(service) || role === 'admin' || lastSyncedAt === null;
