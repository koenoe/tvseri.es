import {
  AppConnectionSyncInputSchema,
  type AppConnectionSyncReply,
  ConnectionServiceSchema,
  isManualSync,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { requestSync } from '@/lib/connections/writes';

import { appError, appRoute } from '../../../../_lib/appRoute';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `POST /api/app/me/connections/:service/sync`: Sync now, the web's
 * `syncConnection` on the same core (`requestSync`). `since` is the first
 * sync's How far back (null: everything), sent only while the card asks
 * it. A sync already running is what was asked for: the answer says so,
 * and the card reads its run. Any other failure is a failed request
 * (AccountGone stays a 401). A manual-sync service syncs through the
 * extension, never here.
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
    const state = await requestSync(
      viewer,
      service,
      since === undefined ? undefined : { since },
    );
    return { state };
  },
);
