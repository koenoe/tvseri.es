import {
  type AppConnectionDisconnected,
  ConnectionDisconnectedSchema,
  ConnectionServiceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { apiFetch } from '@/lib/api/client';

import { appError, appRoute } from '../../../_lib/appRoute';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `DELETE /api/app/me/connections/:service`: Disconnect. The stored session
 * goes; synced episodes stay. `?remove=services`: the service also leaves the
 * member's list, and `removedAt` is where it left, for Undo (`…/keep`).
 */
export const DELETE = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppConnectionDisconnected | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const request = {
      accessToken: viewer.accessToken,
      method: 'DELETE',
      params: { service },
    } as const;
    try {
      if (req.nextUrl.searchParams.get('remove') !== 'services') {
        await apiFetch('/me/connections/:service', request);
        return { removedAt: null };
      }
      const { removedAt } = await apiFetch('/me/connections/:service', {
        ...request,
        query: { remove: 'services' },
        schema: ConnectionDisconnectedSchema,
      });
      return { removedAt };
    } catch {
      return appError('Failed', 502);
    }
  },
);
