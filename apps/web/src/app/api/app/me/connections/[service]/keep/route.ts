import { AppConnectionKeepInputSchema } from '@tvseri.es/schemas';

import { keepServiceFor } from '@/lib/connections/writes';

import { appRoute } from '../../../../_lib/appRoute';
import { bodyOf, type ServiceContext, serviceOf } from '../../../../_lib/input';

/**
 * `POST /api/app/me/connections/:service/keep { at }`: Undo of "Also remove
 * … from Your services", the web's `keepInServices` on the same core
 * (`keepServiceFor`): the service back where it stood, never twice.
 */
export const POST = appRoute(
  async (viewer, req, context: ServiceContext): Promise<Response> => {
    const service = await serviceOf(context);
    const { at } = await bodyOf(req, AppConnectionKeepInputSchema);
    await keepServiceFor(viewer, service, at);
    return new Response(null, { status: 204 });
  },
);
