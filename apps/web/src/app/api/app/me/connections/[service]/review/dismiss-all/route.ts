import {
  AppConnectionDismissAllInputSchema,
  type AppConnectionDismissedAll,
} from '@tvseri.es/schemas';

import { skipAllFor } from '@/lib/connections/review/reviewWrites';
import { skippedAllToast } from '@/lib/connections/review/words';

import { appRoute } from '../../../../../_lib/appRoute';
import {
  bodyOf,
  type ServiceContext,
  serviceOf,
} from '../../../../../_lib/input';

/**
 * `POST /api/app/me/connections/:service/review/dismiss-all { group }`:
 * Skip all, the web's `skipAllEntries` on the same core (`skipAllFor`):
 * the group's open entries closed for good, the ones not loaded yet too.
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    context: ServiceContext,
  ): Promise<AppConnectionDismissedAll> => {
    const service = await serviceOf(context);
    const { group } = await bodyOf(req, AppConnectionDismissAllInputSchema);
    const closed = await skipAllFor(viewer, service, group);
    return { closed, toast: skippedAllToast(closed) };
  },
);
