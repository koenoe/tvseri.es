import {
  type AppConnectionDismissed,
  AppConnectionDismissInputSchema,
  ConnectionServiceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { dismissFor } from '@/lib/connections/review/reviewWrites';
import { skippedToast } from '@/lib/connections/review/words';
import { connectedService } from '@/lib/connections/services';

import { appError, appRoute } from '../../../../../_lib/appRoute';
import { partWayFailure } from '../../../../../_lib/settings/partWayFailure';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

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
    { params }: Context,
  ): Promise<AppConnectionDismissed | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const input = v.safeParse(
      AppConnectionDismissInputSchema,
      await req.json().catch(() => null),
    );
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    const { keys, title } = input.output;
    const { closed, failed } = await dismissFor(viewer, service, keys);
    const failure = partWayFailure(connectedService(service).name, failed);
    return {
      closed: [...closed],
      failed: failure,
      toast: failure === null ? skippedToast(title) : null,
    };
  },
);
