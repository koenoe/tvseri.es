import {
  LinkCodeCancelRequestSchema,
  LinkCodeRequestSchema,
  LinkCodeSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { apiFetch } from '@/lib/api/client';

import { ownPagesRoute, privateJson } from '../../handlers';

/**
 * Mints the card's link code; the API sets its lifetime and binding. A
 * manual-sync service's Sync now mints one whose link runs the sync
 */
export const POST = ownPagesRoute(async (viewer, req) => {
  const body: unknown = await req.json().catch(() => null);
  if (!v.is(LinkCodeRequestSchema, body)) {
    return privateJson({ error: 'Bad request' }, 400);
  }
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
