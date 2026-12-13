import {
  type AppError,
  type AppLinkCode,
  CONNECTION_SIGN_IN,
  ConnectionServiceSchema,
  connectionStorageRead,
  type LinkCode,
  LinkCodeCancelRequestSchema,
  LinkCodeRequestSchema,
  LinkCodeSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { privateJson } from '@/app/api/_lib/answers';
import { ApiError, apiFetch } from '@/lib/api/client';

import { appError, appRoute } from '../../../_lib/appRoute';
import { storageReadFailed } from '../../../_lib/settings/connectionsAnswer';

const RetrySchema = v.object({ retryAt: v.number() });

/**
 * The API's refusals of a manual-sync service's Sync now, as the app's own
 * errors: a run under way (409) is what was asked for; too soon (429) says
 * when it may. Anything else is a failed request.
 */
const mintRefusal = (error: unknown): Response | null => {
  if (!(error instanceof ApiError)) {
    return null;
  }
  if (error.status === 409) {
    return appError('SyncRunning', 409);
  }
  const retry =
    error.status === 429 ? v.safeParse(RetrySchema, error.body) : null;
  return retry?.success
    ? privateJson(
        {
          error: 'SyncTooSoon',
          retryAt: retry.output.retryAt,
        } satisfies AppError,
        429,
      )
    : null;
};

/**
 * `POST /api/app/me/connections/link-code`: a code for this service, and
 * what the app needs to hand a session over with it. Its Connect opens the
 * service's sign-in in the app itself, so the code is never shown: the app
 * holds it until the member signed in, then posts the session it read.
 * `sync`: a manual-sync service's Sync now, whose link runs the sync.
 */
export const POST = appRoute(
  async (viewer, req): Promise<AppLinkCode | Response> => {
    const body: unknown = await req.json().catch(() => null);
    const parsed = v.safeParse(LinkCodeRequestSchema, body);
    if (
      !parsed.success ||
      !v.is(ConnectionServiceSchema, parsed.output.service)
    ) {
      return appError('InvalidRequest', 400);
    }
    const { service, sync } = parsed.output;
    let code: LinkCode;
    try {
      code = await apiFetch('/me/connections/link-code', {
        accessToken: viewer.accessToken,
        // Only the schema's fields: a Sync now's code also asks for its sync
        body: { service, ...(sync && { sync: { since: sync.since } }) },
        method: 'POST',
        schema: LinkCodeSchema,
      });
    } catch (error) {
      const refusal = mintRefusal(error);
      if (refusal) {
        return refusal;
      }
      throw error;
    }
    const { url, cookieDomain, sessionCookie, storage } =
      CONNECTION_SIGN_IN[service];
    // A sign-in kept in the site's storage: the script that reads it, handed
    // over with the code, so the app carries nothing of the service
    const read = storage ? connectionStorageRead(service) : null;
    return {
      code: code.code,
      expiresAt: code.expiresAt,
      signIn: {
        cookieDomain: cookieDomain ?? null,
        sessionCookie: sessionCookie ?? null,
        storage:
          storage && read
            ? {
                origin: storage.origin,
                read: { ...read, failed: storageReadFailed(service) },
              }
            : null,
        url,
      },
    };
  },
);

/**
 * `DELETE /api/app/me/connections/link-code`: the code the app still holds
 * stops working at once (its Connect was cancelled). Only that code: another
 * service's newer one stays.
 */
export const DELETE = appRoute(async (viewer, req): Promise<Response> => {
  const body: unknown = await req.json().catch(() => null);
  if (!v.is(LinkCodeCancelRequestSchema, body)) {
    return appError('InvalidRequest', 400);
  }
  await apiFetch('/me/connections/link-code', {
    accessToken: viewer.accessToken,
    body: { code: body.code },
    method: 'DELETE',
  });
  return new Response(null, { status: 204 });
});
