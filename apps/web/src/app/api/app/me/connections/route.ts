import type { AppConnectedApps } from '@tvseri.es/schemas';

import { ApiError } from '@/lib/api/client';
import { loadConnectionStatuses } from '@/lib/connections/loadStatus';

import { appRoute } from '../../_lib/appRoute';
import { connectionsAnswer } from '../../_lib/settings/connectionsAnswer';

/**
 * `GET /api/app/me/connections`: Connected apps, the web's page in one
 * answer: every service's card in its order, each worded as its panel is
 * (`connectionsAnswer`). Read again while a sync runs and after each of the
 * page's writes. A status that didn't load fails the answer, so the app
 * keeps what it drew rather than read a card as "Not connected".
 */
export const GET = appRoute(async (viewer): Promise<AppConnectedApps> => {
  const [user, statuses] = await Promise.all([
    viewer.user(),
    loadConnectionStatuses(viewer.accessToken),
  ]);
  if (!user) {
    throw new ApiError(404, 'UserNotFound');
  }
  return connectionsAnswer(user.role, user.watchProviders ?? [], statuses);
});
