import {
  type AppConnectionDetail,
  type AppConnectionDisconnected,
  ConnectionServiceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { disconnectWords } from '@/lib/connections/cardWords';
import { loadLastShow } from '@/lib/connections/lastShow';
import { loadNotThisShow } from '@/lib/connections/loadNotThisShow';
import { loadConnectionStatus } from '@/lib/connections/loadStatuses';
import { isLiveStatus } from '@/lib/connections/serviceCard';
import { connectedService } from '@/lib/connections/services';
import { disconnectService } from '@/lib/connections/writes';

import { appError, appRoute } from '../../../_lib/appRoute';
import { connectionDetailAnswer } from '../../../_lib/settings/connectionDetail';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `GET /api/app/me/connections/:service`: an open card's detail, the web's
 * `ServiceCard` reads (the card's status, its remembered wrong matches, the
 * spotlight's show), read when the card opens and again with the page. The
 * status must answer (a failed read, AccountGone the sign-out); the others
 * leave their part out when they can't.
 */
export const GET = appRoute(
  async (
    viewer,
    _req,
    { params }: Context,
  ): Promise<AppConnectionDetail | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const { accessToken } = viewer;
    // Started beside the status; it never rejects
    const remembered = loadNotThisShow(accessToken, service);
    const status = await loadConnectionStatus(accessToken, service);
    const spotlight = isLiveStatus(status) ? status.recent[0] : undefined;
    const [show, notThisShow] = await Promise.all([
      spotlight ? loadLastShow(spotlight.seriesId, spotlight.title) : null,
      remembered,
    ]);
    return connectionDetailAnswer(service, status, show, notThisShow);
  },
);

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
