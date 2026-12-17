import type { AppSettingsServicesSync } from '@tvseri.es/schemas';

import { ApiError } from '@/lib/api/client';

import { appRoute } from '../../../_lib/appRoute';
import { servicesSyncAnswer } from '../../../_lib/settings/servicesSyncAnswer';

/**
 * `GET /api/app/me/watch-providers/sync`: Settings' Streaming services
 * rows that can sync, read beside the services answer (the same
 * `?region=`), as the web's page streams them in after its list
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppSettingsServicesSync> => {
    const user = await viewer.user();
    if (!user) {
      throw new ApiError(404, 'UserNotFound');
    }
    return servicesSyncAnswer(
      user,
      req.nextUrl.searchParams.get('region'),
      viewer.accessToken,
    );
  },
);
