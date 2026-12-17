import {
  ConnectionServiceSchema,
  NotThisShowForgetQuerySchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { forgetNotThisShowFor } from '@/lib/connections/writes';

import { appError, appRoute } from '../../../../_lib/appRoute';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `DELETE /api/app/me/connections/:service/not-this-show?seriesId=&title=`:
 * Forget, the web's `forgetNotThisShow` on the same core: the service's next
 * sync may match that title to the series again. `title` is the item's
 * `title` from the card's detail (the matcher's reading), not its line.
 */
export const DELETE = appRoute(
  async (viewer, req, { params }: Context): Promise<Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const query = v.safeParse(
      NotThisShowForgetQuerySchema,
      Object.fromEntries(req.nextUrl.searchParams),
    );
    if (!query.success) {
      return appError('InvalidRequest', 400);
    }
    await forgetNotThisShowFor(viewer, service, query.output);
    return new Response(null, { status: 204 });
  },
);
