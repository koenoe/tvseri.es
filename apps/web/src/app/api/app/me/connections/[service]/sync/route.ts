import {
  AppConnectionSyncInputSchema,
  type AppConnectionSyncReply,
  isManualSync,
} from '@tvseri.es/schemas';

import { requestSync } from '@/lib/connections/writes';

import { AppNotFound, appRoute } from '../../../../_lib/appRoute';
import { bodyOf, type ServiceContext, serviceOf } from '../../../../_lib/input';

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
    context: ServiceContext,
  ): Promise<AppConnectionSyncReply> => {
    const service = await serviceOf(context);
    if (isManualSync(service)) {
      throw new AppNotFound();
    }
    const { since } = await bodyOf(req, AppConnectionSyncInputSchema);
    const state = await requestSync(
      viewer,
      service,
      since === undefined ? undefined : { since },
    );
    return { state };
  },
);
