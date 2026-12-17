'use server';

import {
  type ConnectionDisconnected,
  ConnectionServiceSchema,
  ConnectionSyncRequestSchema,
  UpdateWebhookSettingsSchema,
} from '@tvseri.es/schemas';
import { refresh, revalidatePath } from 'next/cache';
import * as v from 'valibot';

import { getViewer } from '@/auth/viewer';
import { cookieViewer } from '@/auth/viewerContext';
import { apiFailure } from '@/lib/actions/apiFailure';
import { type ActionResult, actionError, okResult } from '@/lib/actions/result';

import {
  createPlexUrlFor,
  disconnectPlexFor,
  disconnectService,
  keepServiceFor,
  plexUrlFor,
  requestSync,
  updatePlexFor,
} from './writes';

/**
 * The app cards' writes from the web: each checks its input, then the
 * session, then calls the core the native app's routes call too
 * (`writes.ts`). Each acts on the signed-in viewer's own link: the only
 * identity is the session's access token, so a signed-out caller gets
 * `unauthenticated` without an API call.
 */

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
    await createPlexUrlFor(viewer);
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
    await updatePlexFor(viewer, parsed.output);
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
    await disconnectPlexFor(viewer);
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
    const url = await plexUrlFor(viewer);
    return url === null ? actionError('not-found') : okResult({ url });
  } catch (error) {
    return apiFailure('plex', error, STATUSES);
  }
}

/**
 * Sync now. Who may is the API's call (`canSyncNow`), so its 403 is
 * `invalid` here. A sync already running is what was asked for, so the
 * refreshed card shows it instead of an error. `scope` is the first sync's
 * How far back; without it the run reads as it would by itself.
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
    await requestSync(viewer, service.output, body?.output);
  } catch (error) {
    return apiFailure(service.output, error, { 403: 'invalid' });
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
  let disconnected: ConnectionDisconnected;
  try {
    disconnected = await disconnectService(viewer, service.output, alsoRemove);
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
  return okResult(disconnected);
}

/**
 * Undo of "Also remove … from Your services": the service back in its
 * place in the member's list (`keepServiceFor`)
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
  const ctx = await cookieViewer();
  if (!ctx) {
    return actionError('unauthenticated');
  }
  let saved: boolean;
  try {
    saved = await keepServiceFor(ctx, service.output, place.output);
  } catch (error) {
    return apiFailure('settings', error);
  }
  if (saved) {
    // As a save of Your services: Settings re-renders
    revalidatePath('/settings', 'layout');
  }
  return okResult(undefined);
}
