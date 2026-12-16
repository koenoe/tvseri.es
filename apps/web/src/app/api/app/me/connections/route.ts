import {
  type AppConnectedApps,
  ConnectionSummaryListSchema,
} from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';

import { appRoute } from '../../_lib/appRoute';
import { connectionsAnswer } from '../../_lib/settings/connectionsAnswer';

/**
 * `GET /api/app/me/connections`: Connected apps, the web's page in one
 * answer, every service's card in its order. One read of the viewer's
 * links, never one per service. Read when the page shows and after each of
 * its writes.
 */
export const GET = appRoute(async (viewer): Promise<AppConnectedApps> => {
  const [user, { connections }] = await Promise.all([
    viewer.user(),
    apiFetch('/me/connections', {
      accessToken: viewer.accessToken,
      schema: ConnectionSummaryListSchema,
    }),
  ]);
  // No member found is no services, as Home's and the overview's answers
  // take it; a deleted account already threw AccountGone
  return connectionsAnswer(user?.watchProviders ?? [], connections, user?.role);
});
