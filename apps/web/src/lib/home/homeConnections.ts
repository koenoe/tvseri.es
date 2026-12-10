import 'server-only';

import {
  type ConnectionSummary,
  ConnectionSummaryListSchema,
} from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';

/**
 * The viewer's connected streaming services (`GET /me/connections`), for
 * Home's Continue watching title row. Returns null on failure so Continue
 * watching never fails on a secondary connections read.
 */
export async function getHomeConnections(
  accessToken: string,
): Promise<ReadonlyArray<ConnectionSummary> | null> {
  try {
    const result = await apiFetch('/me/connections', {
      accessToken,
      schema: ConnectionSummaryListSchema,
    });
    return result.connections;
  } catch {
    return null;
  }
}
