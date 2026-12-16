import { ConnectionServiceSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { apiFetch } from '@/lib/api/client';

import { appError, appRoute } from '../../../_lib/appRoute';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `DELETE /api/app/me/connections/:service`: Disconnect. The stored session
 * goes; synced episodes stay. The app then forgets its own copy of the
 * sign-in (its web view's store).
 */
export const DELETE = appRoute(
  async (viewer, _req, { params }: Context): Promise<Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    await apiFetch('/me/connections/:service', {
      accessToken: viewer.accessToken,
      method: 'DELETE',
      params: { service },
    });
    return new Response(null, { status: 204 });
  },
);
