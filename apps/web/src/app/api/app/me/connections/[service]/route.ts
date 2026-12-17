import {
  type AppConnectionDisconnected,
  ConnectionServiceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { disconnectWords } from '@/lib/connections/cardWords';
import { connectedService } from '@/lib/connections/services';
import { disconnectService } from '@/lib/connections/writes';

import { appError, appRoute } from '../../../_lib/appRoute';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `DELETE /api/app/me/connections/:service[?remove=services]`: Disconnect,
 * the web's `disconnectConnection` on the same core (`disconnectService`).
 * The stored session goes; synced episodes stay. `remove=services` takes it
 * out of Your services too (the card's "Also remove" choice), and the answer
 * says where it stood, for Undo (`…/keep`). The toast is the web's. The app
 * then forgets its own copy of the sign-in (its web view's store).
 */
export const DELETE = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppConnectionDisconnected | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const remove = req.nextUrl.searchParams.get('remove');
    if (remove !== null && remove !== 'services') {
      return appError('InvalidRequest', 400);
    }
    const { removedAt } = await disconnectService(
      viewer,
      service,
      remove === 'services',
    );
    const words = disconnectWords(connectedService(service).name);
    return {
      removedAt,
      toast:
        removedAt === null
          ? { title: words.disconnected, undo: null }
          : { title: words.removed, undo: words.undo },
    };
  },
);
