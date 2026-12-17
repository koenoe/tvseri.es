import {
  AppConnectionKeepInputSchema,
  ConnectionServiceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { keepServiceFor } from '@/lib/connections/writes';

import { appError, appRoute } from '../../../../_lib/appRoute';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `POST /api/app/me/connections/:service/keep { at }`: Undo of "Also remove
 * … from Your services", the web's `keepInServices` on the same core
 * (`keepServiceFor`): the service back where it stood, never twice.
 */
export const POST = appRoute(
  async (viewer, req, { params }: Context): Promise<Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const input = v.safeParse(
      AppConnectionKeepInputSchema,
      await req.json().catch(() => null),
    );
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    await keepServiceFor(viewer, service, input.output.at);
    return new Response(null, { status: 204 });
  },
);
