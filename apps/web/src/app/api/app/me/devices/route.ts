import {
  type AppNotificationsSaved,
  RegisterDeviceSchema,
} from '@tvseri.es/schemas';

import { registerDeviceFor } from '@/lib/account/notifications';

import { appRoute } from '../../_lib/appRoute';
import { bodyOf } from '../../_lib/input';

/**
 * `PUT /api/app/me/devices`: this phone may be told things, once iOS says
 * so. The app sends it at every launch: Apple may give it another token.
 */
export const PUT = appRoute(
  async (viewer, req): Promise<AppNotificationsSaved> => {
    await registerDeviceFor(viewer, await bodyOf(req, RegisterDeviceSchema));
    return { saved: true };
  },
);
