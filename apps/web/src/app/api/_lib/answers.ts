import 'server-only';

import { ACCOUNT_GONE } from '@tvseri.es/constants';
import { unstable_rethrow } from 'next/navigation';

import { isAccountGone } from '@/auth/me';
import { ApiError } from '@/lib/api/client';

/**
 * How a route handler that answers for one viewer answers, whatever carries
 * the session (the cookie's adapters in `../handlers.ts`, the native app's
 * Bearer one in `../app/_lib/appRoute.ts`): private headers, one mapping of
 * a failed read, and the core they run on (`answerFor`).
 */

export const PRIVATE_CACHE_CONTROL = 'private, no-store';

export const privateJson = (body: unknown, status = 200): Response =>
  Response.json(body, {
    headers: { 'Cache-Control': PRIVATE_CACHE_CONTROL },
    status,
  });

/**
 * Whether the API refused the viewer (`AccountGone`, a token it refused):
 * answered as a 401 however far the work had come, so the client signs out
 * or refreshes its token rather than read it as a failed write
 */
export const refusesViewer = (error: unknown): boolean =>
  isAccountGone(error) || (error instanceof ApiError && error.status === 401);

/**
 * A failed read's answer: the API's `AccountGone` passes through as it is
 * (the browser then forgets the viewer, `forgetViewer`), any other 401 is a
 * 401, everything else a 502.
 */
export function failed(error: unknown): Response {
  unstable_rethrow(error);
  if (refusesViewer(error)) {
    return privateJson(
      { error: isAccountGone(error) ? ACCOUNT_GONE : 'Unauthorized' },
      401,
    );
  }
  if (!(error instanceof ApiError)) {
    console.error('[api] route failed', error);
  }
  return privateJson({ error: 'Failed' }, 502);
}

/**
 * The core of every viewer adapter: what its session source found is either
 * the viewer, or the answer that refuses one (no session, a bad token), sent
 * as it is. With a viewer the handler runs, and what it throws becomes
 * `failed`'s answer.
 */
export async function answerFor<Viewer>(
  found: Viewer | Response,
  run: (viewer: Viewer) => Promise<Response>,
): Promise<Response> {
  return found instanceof Response ? found : run(found).catch(failed);
}
