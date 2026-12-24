import { NotThisShowForgetQuerySchema } from '@tvseri.es/schemas';

import { forgetNotThisShowFor } from '@/lib/connections/writes';

import { appRoute } from '../../../../_lib/appRoute';
import { type ServiceContext, serviceOf, valid } from '../../../../_lib/input';

/**
 * `DELETE /api/app/me/connections/:service/not-this-show?seriesId=&title=`:
 * Forget, the web's `forgetNotThisShow` on the same core: the service's next
 * sync may match that title to the series again. `title` is the item's
 * `title` from the card's detail (the matcher's reading), not its line.
 */
export const DELETE = appRoute(
  async (viewer, req, context: ServiceContext): Promise<Response> => {
    const service = await serviceOf(context);
    const query = valid(
      NotThisShowForgetQuerySchema,
      Object.fromEntries(req.nextUrl.searchParams),
    );
    await forgetNotThisShowFor(viewer, service, query);
    return new Response(null, { status: 204 });
  },
);
