import 'server-only';

import {
  type NotificationKind,
  type NotificationSettings,
  NotificationSettingsSchema,
  type RegisterDevice,
} from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';

/** The app's Notifications page and the phones it is told things on (`/me/notifications`, `/me/devices`) */

type Token = Pick<ViewerContext, 'accessToken'>;

export const readNotificationsFor = (
  ctx: Token,
): Promise<NotificationSettings> =>
  apiFetch('/me/notifications', {
    accessToken: ctx.accessToken,
    schema: NotificationSettingsSchema,
  });

export async function setNotificationFor(
  ctx: Token,
  kind: NotificationKind,
  on: boolean,
): Promise<void> {
  await apiFetch('/me/notifications/:kind', {
    accessToken: ctx.accessToken,
    body: { on },
    method: 'PUT',
    params: { kind },
  });
}

export async function registerDeviceFor(
  ctx: Token,
  device: RegisterDevice,
): Promise<void> {
  await apiFetch('/me/devices', {
    accessToken: ctx.accessToken,
    body: device,
    method: 'PUT',
  });
}

export async function removeDeviceFor(
  ctx: Token,
  token: string,
): Promise<void> {
  await apiFetch('/me/devices/remove', {
    accessToken: ctx.accessToken,
    body: { token },
    method: 'POST',
  });
}
