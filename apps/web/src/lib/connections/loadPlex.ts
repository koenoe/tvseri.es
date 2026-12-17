import 'server-only';

import type { WebhookStatus } from '@tvseri.es/schemas';
import { cache } from 'react';

import { apiFetch } from '@/lib/api/client';

/**
 * `GET /webhook/type/plex/status`, never the token; a failed read throws
 * (Plex's own card, which never claims "not connected" for it)
 */
export const readPlexStatus = (accessToken: string): Promise<WebhookStatus> =>
  apiFetch<WebhookStatus>('/webhook/type/:type/status', {
    accessToken,
    params: { type: 'plex' },
  });

/**
 * Plex's status, `null` when the API didn't answer: the nav line and hero
 * then leave Plex out instead of claiming "not connected".
 */
export const loadPlexStatus = cache(
  (accessToken: string): Promise<WebhookStatus | null> =>
    readPlexStatus(accessToken).catch(() => null),
);
