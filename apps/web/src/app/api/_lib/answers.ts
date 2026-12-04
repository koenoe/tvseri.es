import 'server-only';

import { ACCOUNT_GONE } from '@tvseri.es/constants';
import { unstable_rethrow } from 'next/navigation';

import { isAccountGone } from '@/auth/me';
import { ApiError } from '@/lib/api/client';

/**
 * How a route handler that answers for one viewer answers, whatever carries
 * the session (the cookie's adapters in `../handlers.ts`, a Bearer one
 * later): private headers, and one mapping of a failed read.
 */

/** Per viewer: never kept by the browser or a shared cache */
export const PRIVATE_CACHE_CONTROL = 'private, no-store';

/** A JSON answer only this viewer's browser sees */
export const privateJson = (body: unknown, status = 200): Response =>
  Response.json(body, {
    headers: { 'Cache-Control': PRIVATE_CACHE_CONTROL },
    status,
  });

/**
 * A failed read's answer: the API's `AccountGone` passes through as it is
 * (the browser then forgets the viewer, `forgetViewer`), any other 401 is a
 * 401, everything else a 502.
 */
export function failed(error: unknown): Response {
  unstable_rethrow(error);
  if (isAccountGone(error)) {
    return privateJson({ error: ACCOUNT_GONE }, 401);
  }
  if (error instanceof ApiError && error.status === 401) {
    return privateJson({ error: 'Unauthorized' }, 401);
  }
  if (!(error instanceof ApiError)) {
    console.error('[api] route failed', error);
  }
  return privateJson({ error: 'Failed' }, 502);
}
