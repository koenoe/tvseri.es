import {
  type AppNotificationsSaved,
  RemoveDeviceSchema,
} from '@tvseri.es/schemas';

import { removeDeviceFor } from '@/lib/account/notifications';

import { appRoute } from '../../../_lib/appRoute';
import { bodyOf } from '../../../_lib/input';

/**
 * `POST /api/app/me/devices/remove`: the member signs out on this phone, or
 * turned notifications off in iOS. A body, for the token stays out of URLs.
 */
export const POST = appRoute(
  async (viewer, req): Promise<AppNotificationsSaved> => {
    await removeDeviceFor(
      viewer,
      (await bodyOf(req, RemoveDeviceSchema)).token,
    );
    return { saved: true };
  },
);
