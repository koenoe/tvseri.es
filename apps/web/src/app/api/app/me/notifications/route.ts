import type { AppNotifications } from '@tvseri.es/schemas';

import { readNotificationsFor } from '@/lib/account/notifications';
import {
  NOTIFICATION_CARDS,
  NOTIFICATIONS_LEDE,
  notificationRows,
} from '@/lib/notifications/rows';

import { appRoute } from '../../_lib/appRoute';

/** `GET /api/app/me/notifications`: Settings' Notifications */
export const GET = appRoute(
  async (viewer): Promise<AppNotifications> => ({
    lede: NOTIFICATIONS_LEDE,
    rows: notificationRows(await readNotificationsFor(viewer)),
    words: NOTIFICATION_CARDS,
  }),
);
