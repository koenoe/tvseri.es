'use server';

import {
  type ConnectionDisconnected,
  ConnectionDisconnectedSchema,
  ConnectionServiceSchema,
  ConnectionSyncRequestSchema,
  UpdateWebhookSettingsSchema,
  UserSchema,
  type WatchProvider,
} from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, pickedServiceOf } from '@tvseri.es/utils';
import { refresh, revalidatePath } from 'next/cache';
import * as v from 'valibot';

import { getViewer } from '@/auth/viewer';
import { apiFailure } from '@/lib/actions/apiFailure';
import { type ActionResult, actionError, okResult } from '@/lib/actions/result';
import { ApiError, apiFetch } from '@/lib/api/client';
import getBaseUrl from '@/lib/getBaseUrl';
import { updateWatchProviders } from '@/lib/watchProviders/actions';

import { webhookUrl } from './webhookUrl';

/**
 * The app cards' writes. Each acts on the signed-in viewer's own link: the
 * only identity is the session's access token, so a signed-out caller gets
 * `unauthenticated` without an API call.
 */

const PROVIDER = { type: 'plex' } as const;

/** A place in the member's list (0-based) */
const PlaceSchema = v.pipe(v.number(), v.integer(), v.minValue(0));

/** A 400 is a setting the API refuses */
const STATUSES = { 400: 'invalid' } as const;

/** Create my Plex URL / New URL: the previous URL stops working. */
export async function createPlexUrl(): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  try {
    await apiFetch('/webhook/type/:type', {
      accessToken: viewer.accessToken,
      method: 'POST',
      params: PROVIDER,
    });
  } catch (error) {
    return apiFailure('plex', error, STATUSES);
  }
  refresh();
  return okResult(undefined);
}

/**
 * Pause scrobbling and whose plays count (`onlyAccountId` is the last
 * scrobble's account, or null for everyone; the API refuses any other id).
 */
export async function updatePlex(input: unknown): Promise<ActionResult> {
  const parsed = v.safeParse(UpdateWebhookSettingsSchema, input);
  if (!parsed.success) {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  try {
    await apiFetch('/webhook/type/:type', {
      accessToken: viewer.accessToken,
      body: parsed.output,
      method: 'PATCH',
      params: PROVIDER,
    });
  } catch (error) {
    return apiFailure('plex', error, STATUSES);
  }
  refresh();
  return okResult(undefined);
}

/** Disconnect: the URL stops working; what was marked stays. */
export async function disconnectPlex(): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  try {
    await apiFetch('/webhook/type/:type', {
      accessToken: viewer.accessToken,
      method: 'DELETE',
      params: PROVIDER,
    });
  } catch (error) {
    return apiFailure('plex', error, STATUSES);
  }
  refresh();
  return okResult(undefined);
}

/**
 * The full webhook URL, only on Show or Copy: the token is a bearer secret,
 * so it is never in the page's HTML or RSC payload, and never logged. A
 * read, but a server action on purpose: a POST is never cached or
 * prefetched, so the URL can't land in a browser or shared cache.
 */
export async function revealPlexUrl(): Promise<
  ActionResult<Readonly<{ url: string }>>
> {
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  try {
    const { token } = await apiFetch<Readonly<{ token: string | null }>>(
      '/webhook/type/:type',
      { accessToken: viewer.accessToken, params: PROVIDER },
    );
    if (!token) {
      return actionError('not-found');
    }
    return okResult({ url: webhookUrl(getBaseUrl(), 'plex', token) });
  } catch (error) {
    return apiFailure('plex', error, STATUSES);
  }
}

/**
 * Sync now. Who may is the API's call (`canSyncNow`), so its 403 is
 * `invalid` here. A sync already running (409) is what was asked for, so
 * the refreshed card shows it instead of an error. `scope` is the first
 * sync's How far back; without it the run reads as it would by itself.
 */
export async function syncConnection(
  input: unknown,
  scope?: unknown,
): Promise<ActionResult> {
  const service = v.safeParse(ConnectionServiceSchema, input);
  const body =
    scope === undefined
      ? null
      : v.safeParse(ConnectionSyncRequestSchema, scope);
  if (!service.success || (body && !body.success)) {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  try {
    await apiFetch('/me/connections/:service/sync', {
      accessToken: viewer.accessToken,
      ...(body?.success && { body: body.output }),
      method: 'POST',
      params: { service: service.output },
    });
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 409)) {
      return apiFailure(service.output, error, { 403: 'invalid' });
    }
  }
  refresh();
  return okResult(undefined);
}

/** Disconnect a service: the stored session goes; synced episodes stay. */
export async function disconnectConnection(
  input: unknown,
  /** "Also remove … from Your services": it leaves the member's list too */
  alsoRemove: unknown = false,
): Promise<ActionResult<ConnectionDisconnected>> {
  const service = v.safeParse(ConnectionServiceSchema, input);
  if (!service.success || typeof alsoRemove !== 'boolean') {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  const request = {
    accessToken: viewer.accessToken,
    method: 'DELETE',
    params: { service: service.output },
  } as const;
  let removedAt: number | null = null;
  try {
    if (alsoRemove) {
      ({ removedAt } = await apiFetch('/me/connections/:service', {
        ...request,
        query: { remove: 'services' },
        schema: ConnectionDisconnectedSchema,
      }));
    } else {
      await apiFetch('/me/connections/:service', request);
    }
  } catch (error) {
    return apiFailure(service.output, error, STATUSES);
  }
  if (alsoRemove) {
    // The list changed too: every settings page that shows it re-renders,
    // as a save of Your services does
    revalidatePath('/settings', 'layout');
  } else {
    refresh();
  }
  return okResult({ removedAt });
}

/**
 * Undo of "Also remove … from Your services": the service back in the
 * member's list at the place it left (or the end, if the list got shorter
 * since), never twice. A plan of it picked beside it (Netflix with Ads) is
 * another pick, so it never stands in for the service
 */
export async function keepInServices(
  input: unknown,
  at: unknown,
): Promise<ActionResult> {
  const service = v.safeParse(ConnectionServiceSchema, input);
  const place = v.safeParse(PlaceSchema, at);
  if (!service.success || !place.success) {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  let list: ReadonlyArray<WatchProvider>;
  try {
    ({ watchProviders: list = [] } = await apiFetch('/me', {
      accessToken: viewer.accessToken,
      schema: UserSchema,
    }));
  } catch (error) {
    return apiFailure('settings', error);
  }
  if (list.some((provider) => pickedServiceOf(provider) === service.output)) {
    return okResult(undefined);
  }
  // Ids alone: the API names each service
  const back = list.map(({ id }) => ({ id }));
  back.splice(Math.min(place.output, back.length), 0, {
    id: CONNECTION_PROVIDERS[service.output].id,
  });
  const saved = await updateWatchProviders({ watchProviders: back });
  return saved.ok ? okResult(undefined) : saved;
}
