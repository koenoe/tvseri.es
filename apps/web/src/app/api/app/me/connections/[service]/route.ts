import type {
  AppConnectionDetail,
  AppConnectionDisconnected,
} from '@tvseri.es/schemas';

import { disconnectWords } from '@/lib/connections/cardWords';
import { loadNotThisShow } from '@/lib/connections/loadNotThisShow';
import { loadConnectionStatus } from '@/lib/connections/loadStatuses';
import { loadConnectionUnresolved } from '@/lib/connections/review/loadUnresolved';
import { reviewPlanOf } from '@/lib/connections/serviceCard';
import { connectedService } from '@/lib/connections/services';
import { disconnectService } from '@/lib/connections/writes';

import { AppRefusal, appRoute } from '../../../_lib/appRoute';
import { type ServiceContext, serviceOf } from '../../../_lib/input';
import { connectionDetailAnswer } from '../../../_lib/settings/connectionDetail';
import { connectionReviewAnswer } from '../../../_lib/settings/connectionReview';

/**
 * `GET /api/app/me/connections/:service`: an open card's detail, the web's
 * `ServiceCard` reads (the card's status, its remembered wrong matches, the
 * spotlight's show, the review list's first page), read when the card
 * opens and again with the page. The status must answer (a failed read,
 * AccountGone the sign-out); the others leave their part out when they
 * can't.
 */
export const GET = appRoute(
  async (
    viewer,
    _req,
    context: ServiceContext,
  ): Promise<AppConnectionDetail> => {
    const service = await serviceOf(context);
    const { accessToken } = viewer;
    // Started beside the status; they never reject, so leaving the review's
    // page unread (nothing to review) is safe
    const remembered = loadNotThisShow(accessToken, service);
    const unresolved = loadConnectionUnresolved(accessToken, service);
    const status = await loadConnectionStatus(accessToken, service);
    const plan = reviewPlanOf(status);
    const [detail, page] = await Promise.all([
      remembered.then((rows) => connectionDetailAnswer(service, status, rows)),
      plan?.readPage ? unresolved : null,
    ]);
    return {
      ...detail,
      review: connectionReviewAnswer(plan, page),
    };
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
    context: ServiceContext,
  ): Promise<AppConnectionDisconnected> => {
    const service = await serviceOf(context);
    const remove = req.nextUrl.searchParams.get('remove');
    if (remove !== null && remove !== 'services') {
      throw new AppRefusal('InvalidRequest', 400);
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
