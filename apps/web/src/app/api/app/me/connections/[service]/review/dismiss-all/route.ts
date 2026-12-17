import {
  AppConnectionDismissAllInputSchema,
  type AppConnectionDismissedAll,
  ConnectionServiceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { skipAllFor } from '@/lib/connections/review/reviewWrites';
import { skippedAllToast } from '@/lib/connections/review/words';

import { appError, appRoute } from '../../../../../_lib/appRoute';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `POST /api/app/me/connections/:service/review/dismiss-all { group }`:
 * Skip all, the web's `skipAllEntries` on the same core (`skipAllFor`):
 * the group's open entries closed for good, the ones not loaded yet too.
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppConnectionDismissedAll | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const input = v.safeParse(
      AppConnectionDismissAllInputSchema,
      await req.json().catch(() => null),
    );
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    const closed = await skipAllFor(viewer, service, input.output.group);
    return { closed, toast: skippedAllToast(closed) };
  },
);
