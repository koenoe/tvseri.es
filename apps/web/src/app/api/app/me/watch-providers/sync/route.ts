import type { AppSettingsServicesSync } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { memberOf } from '../../../_lib/input';
import { servicesSyncAnswer } from '../../../_lib/settings/servicesSyncAnswer';

/**
 * `GET /api/app/me/watch-providers/sync`: Settings' Streaming services
 * rows that can sync, read beside the services answer (the same
 * `?region=`), as the web's page streams them in after its list
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppSettingsServicesSync> => {
    return servicesSyncAnswer(
      await memberOf(viewer),
      req.nextUrl.searchParams.get('region'),
      viewer.accessToken,
    );
  },
);
