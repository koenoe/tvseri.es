import 'server-only';

import {
  type ConnectionDisconnected,
  ConnectionDisconnectedSchema,
  type ConnectionService,
  type ConnectionSyncRequest,
  type UpdateWebhookSettings,
  UserSchema,
} from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, pickedServiceOf } from '@tvseri.es/utils';

import type { ViewerContext } from '@/auth/viewerContext';
import { setServicesFor } from '@/lib/account/services';
import { ApiError, apiFetch } from '@/lib/api/client';
import getBaseUrl from '@/lib/getBaseUrl';

import { webhookUrl } from './webhookUrl';

/**
 * The app cards' writes, for whoever carries the session: the web's server
 * actions (the cookie) and the native app's routes (the Bearer token) call
 * the same core with the viewer's token. A failed API call throws, so the
 * action words it (`apiFailure`) and the app's door answers it (an
 * `AccountGone` stays the app's sign-out). Never a `'use server'` file:
 * every export there is an endpoint, and these take a token.
 */

type Token = Pick<ViewerContext, 'accessToken'>;

const PLEX = { type: 'plex' } as const;

/**
 * Sync now. A sync already running (409) is what was asked for, so it
 * answers `running` instead of failing. `scope` is the first sync's How far
 * back; without it the run reads as it would by itself.
 */
export async function requestSync(
  { accessToken }: Token,
  service: ConnectionService,
  scope?: ConnectionSyncRequest,
): Promise<'queued' | 'running'> {
  try {
    await apiFetch('/me/connections/:service/sync', {
      accessToken,
      ...(scope && { body: scope }),
      method: 'POST',
      params: { service },
    });
    return 'queued';
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      return 'running';
    }
    throw error;
  }
}

/**
 * Disconnect a service: the stored session goes; synced episodes stay.
 * `alsoRemove` takes it out of Your services too, and says where it was.
 */
export async function disconnectService(
  { accessToken }: Token,
  service: ConnectionService,
  alsoRemove: boolean,
): Promise<ConnectionDisconnected> {
  const request = {
    accessToken,
    method: 'DELETE',
    params: { service },
  } as const;
  if (!alsoRemove) {
    await apiFetch('/me/connections/:service', request);
    return { removedAt: null };
  }
  return apiFetch('/me/connections/:service', {
    ...request,
    query: { remove: 'services' },
    schema: ConnectionDisconnectedSchema,
  });
}

/**
 * Undo of "Also remove … from Your services": the service back in the
 * member's list at the place it left (or the end, if the list got shorter
 * since), never twice. A plan of it picked beside it (Netflix with Ads) is
 * another pick, so it never stands in for the service. Answers whether the
 * list changed.
 */
export async function keepServiceFor(
  ctx: ViewerContext,
  service: ConnectionService,
  place: number,
): Promise<boolean> {
  const { watchProviders: list = [] } = await apiFetch('/me', {
    accessToken: ctx.accessToken,
    schema: UserSchema,
  });
  if (list.some((provider) => pickedServiceOf(provider) === service)) {
    return false;
  }
  // Ids alone: the API names each service
  const back = list.map(({ id }) => ({ id }));
  back.splice(Math.min(place, back.length), 0, {
    id: CONNECTION_PROVIDERS[service].id,
  });
  await setServicesFor(ctx, { watchProviders: back });
  return true;
}

/**
 * Forget a Not this show: the service's next sync may match that title to
 * the series again
 */
export async function forgetNotThisShowFor(
  { accessToken }: Token,
  service: ConnectionService,
  { seriesId, title }: Readonly<{ seriesId: number; title: string }>,
): Promise<void> {
  await apiFetch('/me/connections/:service/not-this-show', {
    accessToken,
    method: 'DELETE',
    params: { service },
    query: { seriesId: String(seriesId), title },
  });
}

/** Create my Plex URL / New URL: the previous URL stops working */
export async function createPlexUrlFor({ accessToken }: Token): Promise<void> {
  await apiFetch('/webhook/type/:type', {
    accessToken,
    method: 'POST',
    params: PLEX,
  });
}

/**
 * Pause scrobbling and whose plays count (`onlyAccountId` is the last
 * scrobble's account, or null for everyone; the API refuses any other id)
 */
export async function updatePlexFor(
  { accessToken }: Token,
  settings: UpdateWebhookSettings,
): Promise<void> {
  await apiFetch('/webhook/type/:type', {
    accessToken,
    body: settings,
    method: 'PATCH',
    params: PLEX,
  });
}

/** Disconnect Plex: the URL stops working; what was marked stays */
export async function disconnectPlexFor({ accessToken }: Token): Promise<void> {
  await apiFetch('/webhook/type/:type', {
    accessToken,
    method: 'DELETE',
    params: PLEX,
  });
}

/**
 * The full webhook URL; null when none was created. The token is a bearer
 * secret: only ever asked for by a POST (Show, Copy), never logged.
 */
export async function plexUrlFor({
  accessToken,
}: Token): Promise<string | null> {
  const { token } = await apiFetch<Readonly<{ token: string | null }>>(
    '/webhook/type/:type',
    { accessToken, params: PLEX },
  );
  return token ? webhookUrl(getBaseUrl(), 'plex', token) : null;
}
