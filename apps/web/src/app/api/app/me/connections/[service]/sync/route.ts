import {
  AppConnectionSyncInputSchema,
  type AppConnectionSyncReply,
  ConnectionServiceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { ApiError, apiFetch } from '@/lib/api/client';

import { appError, appRoute } from '../../../../_lib/appRoute';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

const StateSchema = v.picklist(['queued', 'running']);

/**
 * `POST /api/app/me/connections/:service/sync`: Sync now, the web's
 * `syncConnection`. `since` is the first sync's How far back (null:
 * everything). Who may is the API's call (`canSyncNow`), so its refusal is a
 * failed request. A sync already running (409) is what was asked for: the
 * answer says so, and the card reads its run. A manual-sync service's Sync
 * now isn't this: its sign-in is read again through a link (`link-code`).
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppConnectionSyncReply | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const parsed = v.safeParse(
      AppConnectionSyncInputSchema,
      await req.json().catch(() => null),
    );
    if (!parsed.success) {
      return appError('InvalidRequest', 400);
    }
    try {
      const queued = await apiFetch<{ state: unknown }>(
        '/me/connections/:service/sync',
        {
          accessToken: viewer.accessToken,
          body: { since: parsed.output.since },
          method: 'POST',
          params: { service },
        },
      );
      return {
        state: v.is(StateSchema, queued.state) ? queued.state : 'queued',
      };
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        return { state: 'running' };
      }
      return appError('Failed', 502);
    }
  },
);
