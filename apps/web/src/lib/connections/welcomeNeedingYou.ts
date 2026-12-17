import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';

type Facts = Pick<ConnectionStatus, 'connected' | 'lastSyncedAt' | 'sync'>;

/**
 * The card the welcome's connect step opens on its own: the first service,
 * in the step's order, just linked and waiting for its first sync, so How
 * far back and Sync now are in view. Settings opens by `appNeedingYou`
 * instead (signed out, stopped): the welcome is where a member connects for
 * the first time, never where they repair a link, and its order never
 * ranks by state, so nothing moves while the step is open.
 */
export function welcomeNeedingYou(
  order: ReadonlyArray<ConnectionService>,
  statusOf: (service: ConnectionService) => Facts | null | undefined,
): ConnectionService | '' {
  return (
    order.find((service) => {
      const status = statusOf(service);
      return (
        status?.connected &&
        status.lastSyncedAt === null &&
        status.sync === null
      );
    }) ?? ''
  );
}
