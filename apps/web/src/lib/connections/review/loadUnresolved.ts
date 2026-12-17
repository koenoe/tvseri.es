import 'server-only';

import {
  type ConnectionService,
  type ConnectionUnresolvedPage,
  ConnectionUnresolvedPageSchema,
} from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';

/** The review list's page after `cursor` (the API's last key); null: the first */
export const unresolvedPage = (
  { accessToken }: Pick<ViewerContext, 'accessToken'>,
  service: ConnectionService,
  cursor: string | null,
): Promise<ConnectionUnresolvedPage> =>
  apiFetch('/me/connections/:service/unresolved', {
    accessToken,
    params: { service },
    query: cursor === null ? undefined : { cursor },
    schema: ConnectionUnresolvedPageSchema,
  });

/**
 * The first page of the sync's review list, for a card; never cached.
 * `null` when the API didn't answer, so the card leaves the list out rather
 * than fail.
 */
export const loadConnectionUnresolved = (
  accessToken: string,
  service: ConnectionService,
): Promise<ConnectionUnresolvedPage | null> =>
  unresolvedPage({ accessToken }, service, null).catch(() => null);
