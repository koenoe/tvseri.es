import {
  LinkCodeCancelRequestSchema,
  LinkCodeRequestSchema,
  LinkCodeSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';
import { privateJson } from '@/app/api/_lib/answers';
import { ApiError, apiFetch } from '@/lib/api/client';
import { ownPagesRoute } from '../../handlers';

const RetrySchema = v.object({ retryAt: v.number() });

const syncRefusal = (error: unknown): Response | null => {
  if (!(error instanceof ApiError)) {
    return null;
  }
  if (error.status === 409) {
    return privateJson({ error: 'A sync is already running' }, 409);
  }
  const retry = v.safeParse(RetrySchema, error.body);
  return error.status === 429 && retry.success
    ? privateJson({ retryAt: retry.output.retryAt }, 429)
    : null;
};

/**
 * Mints the card's link code; the API sets its lifetime and binding. A
 * manual-sync service's Sync now mints one whose link runs the sync
 */
export const POST = ownPagesRoute(async (viewer, req) => {
  const body: unknown = await req.json().catch(() => null);
  if (!v.is(LinkCodeRequestSchema, body)) {
    return privateJson({ error: 'Bad request' }, 400);
  }
  try {
    const code = await apiFetch('/me/connections/link-code', {
      accessToken: viewer.accessToken,
      // Only the schema's fields: a Sync now's code also asks for its sync
      body: {
        service: body.service,
        ...(body.sync && { sync: { since: body.sync.since } }),
      },
      method: 'POST',
      schema: LinkCodeSchema,
    });
    return privateJson(code);
  } catch (error) {
    // A manual-sync service's Sync now too soon (when it may: `retryAt`),
    // or while one runs: the card says so
    const refused = syncRefusal(error);
    if (refused) {
      return refused;
    }
    throw error;
  }
});

/**
 * Cancel: a code read off the screen stops working the moment the viewer
 * gives up. Only the code the card holds: another card's newer one stays.
 */
export const DELETE = ownPagesRoute(async (viewer, req) => {
  const body: unknown = await req.json().catch(() => null);
  if (!v.is(LinkCodeCancelRequestSchema, body)) {
    return privateJson({ error: 'Bad request' }, 400);
  }
  await apiFetch('/me/connections/link-code', {
    accessToken: viewer.accessToken,
    body: { code: body.code },
    method: 'DELETE',
  });
  return new Response(null, { status: 204 });
});
