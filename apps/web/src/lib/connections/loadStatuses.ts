import 'server-only';

import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionStatus,
  ConnectionStatusSchema,
} from '@tvseri.es/schemas';
import { cache } from 'react';

import { apiFetch } from '@/lib/api/client';

/**
 * Never cached. Throws when the API didn't answer, so an open card fails to
 * its boundary (the app's door: a failed read, AccountGone the sign-out)
 * instead of claiming "Not connected".
 */
export const loadConnectionStatus = cache(
  (
    accessToken: string,
    service: ConnectionService,
  ): Promise<ConnectionStatus> =>
    apiFetch('/me/connections/:service', {
      accessToken,
      params: { service },
      schema: ConnectionStatusSchema,
    }),
);

/** A list's read of one card: `null` when the API didn't answer */
export const loadConnectionStatusOrNull = (
  accessToken: string,
  service: ConnectionService,
): Promise<ConnectionStatus | null> =>
  loadConnectionStatus(accessToken, service).catch(() => null);

/** Every card's status; one that didn't answer is `null` */
export const loadConnectionStatuses = cache(
  async (
    accessToken: string,
  ): Promise<
    Readonly<Partial<Record<ConnectionService, ConnectionStatus | null>>>
  > =>
    Object.fromEntries(
      await Promise.all(
        CONNECTION_SERVICES.map(
          async (service) =>
            [
              service,
              await loadConnectionStatusOrNull(accessToken, service),
            ] as const,
        ),
      ),
    ),
);
