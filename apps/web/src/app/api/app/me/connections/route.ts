import { type AppConnectedApps, CONNECTION_SERVICES } from '@tvseri.es/schemas';

import { appRoute } from '../../_lib/appRoute';
import { loadConnectedApps } from '../../_lib/settings/connectedCards';
import { connectionsAnswer } from '../../_lib/settings/connectionsAnswer';

/**
 * `GET /api/app/me/connections`: Connected apps, the web's page in one
 * answer, every service's card in its order. Read when the page shows,
 * after each of its writes, and while a run is under way.
 */
export const GET = appRoute(
  async (viewer): Promise<AppConnectedApps> =>
    connectionsAnswer(
      await loadConnectedApps(viewer, () => CONNECTION_SERVICES),
    ),
);
