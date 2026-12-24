import {
  type AppConnectionDismissed,
  AppConnectionDismissInputSchema,
} from '@tvseri.es/schemas';

import { dismissFor } from '@/lib/connections/review/reviewWrites';
import { skippedToast } from '@/lib/connections/review/words';
import { connectedService } from '@/lib/connections/services';

import { appRoute } from '../../../../../_lib/appRoute';
import {
  bodyOf,
  type ServiceContext,
  serviceOf,
} from '../../../../../_lib/input';
import { partWayFailure } from '../../../../../_lib/settings/partWayFailure';

/**
 * `POST /api/app/me/connections/:service/review/dismiss { keys, title }`:
 * Skip, the web's `dismissEntries` on the same core (`dismissFor`): the
 * entries leave the list, and later syncs never bring them back. A Skip
 * that stopped part-way answers what it closed and the failure, worded.
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    context: ServiceContext,
  ): Promise<AppConnectionDismissed> => {
    const service = await serviceOf(context);
    const { keys, title } = await bodyOf(req, AppConnectionDismissInputSchema);
    const { closed, failed } = await dismissFor(viewer, service, keys);
    const failure = partWayFailure(connectedService(service).name, failed);
    return {
      closed: [...closed],
      failed: failure,
      toast: failure === null ? skippedToast(title) : null,
    };
  },
);
