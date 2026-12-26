import type { AppNotifications } from '@tvseri.es/schemas';

import { readNotificationsFor } from '@/lib/account/notifications';
import { loadPopularArt } from '@/lib/notifications/popularArt';
import {
  NOTIFICATION_CARDS,
  NOTIFICATIONS_LEDE,
  notificationRows,
} from '@/lib/notifications/rows';

import { appRoute } from '../../_lib/appRoute';
import { optionalRead } from '../../_lib/optionalRead';

/** `GET /api/app/me/notifications`: Settings' Notifications */
export const GET = appRoute(async (viewer): Promise<AppNotifications> => {
  const settings = await readNotificationsFor(viewer);
  const popular = await optionalRead(loadPopularArt(settings));
  return {
    lede: NOTIFICATIONS_LEDE,
    rows: notificationRows(settings, popular ?? undefined),
    words: NOTIFICATION_CARDS,
  };
});
