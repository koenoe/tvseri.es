import {
  AppConnectionSyncInputSchema,
  type AppConnectionSyncReply,
  ConnectionServiceSchema,
  isManualSync,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { ApiError, apiFetch } from '@/lib/api/client';

import { appError, appRoute } from '../../../../_lib/appRoute';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `POST /api/app/me/connections/:service/sync`: Sync now, the web's
 * `syncConnection`. `since` is the first sync's How far back (null:
 * everything), sent only while the card asks it. A sync already running
 * (409) is what was asked for: the answer says so, and the card reads its
 * run. Any other failure is a failed request (`failed()`: AccountGone stays
 * a 401). A manual-sync service syncs through the extension, never here.
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppConnectionSyncReply | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service) || isManualSync(service)) {
      return appError('NotFound', 404);
    }
    const input = v.safeParse(
      AppConnectionSyncInputSchema,
      await req.json().catch(() => null),
    );
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    const { since } = input.output;
    try {
      await apiFetch('/me/connections/:service/sync', {
        accessToken: viewer.accessToken,
        body: since === undefined ? {} : { since },
        method: 'POST',
        params: { service },
      });
      return { state: 'queued' };
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        return { state: 'running' };
      }
      throw error;
    }
  },
);
