import { TMDB_ID_PATTERN } from '@tvseri.es/constants';
import 'server-only';

import type { NextRequest } from 'next/server';
import { getViewer, type Viewer } from '@/auth/viewer';
import isSameOriginRequest, {
  crossSiteRefused,
} from '@/lib/security/sameOrigin';

import { answerFor, PRIVATE_CACHE_CONTROL, privateJson } from './_lib/answers';

/**
 * What the web's route handlers share: the id check, and for the ones that
 * answer for the signed-in viewer (`/api/me/*`, `/api/u/*`, `/api/admin/*`)
 * one adapter, `viewerRoute`, that owns the private header, the 401 and the
 * mapping of a failed API read (both in `_lib/answers.ts`, for any adapter);
 * `ownPagesRoute` and `adminRoute` narrow it. Public handlers use
 * `CACHE_HEADERS` instead.
 */

const TMDB_ID = new RegExp(`^${TMDB_ID_PATTERN}$`);

/** A TMDB id (a show, a person) as a path segment: up to `MAX_TMDB_ID_DIGITS`, no leading zero */
export const isTmdbId = (value: string): boolean => TMDB_ID.test(value);

/** Four digits: TMDB numbers some shows' seasons by year */
const SEASON_OR_EPISODE = /^\d{1,4}$/;

/** A season or episode number as a path segment */
export const isSeasonOrEpisode = (value: string): boolean =>
  SEASON_OR_EPISODE.test(value);

/**
 * A route handler for the signed-in viewer. Verifies the token from the
 * cookie (`getViewer(req)`; the proxy has already answered 401 without a
 * session and refreshed it), answers 401 without one, maps anything the
 * handler throws (`failed`), and makes every answer `private, no-store`.
 * The handler only reads and answers.
 *
 * @example
 * export const GET = viewerRoute(async (viewer) =>
 *   Response.json(await fetchLibraryIds(viewer.accessToken)),
 * );
 */
export function viewerRoute<Context>(
  handler: (
    viewer: Viewer,
    req: NextRequest,
    context: Context,
  ) => Promise<Response>,
): (req: NextRequest, context: Context) => Promise<Response> {
  return async (req, context) => {
    const viewer = await getViewer(req);
    const response = await answerFor(
      viewer ?? privateJson({ error: 'Unauthorized' }, 401),
      (found) => handler(found, req, context),
    );
    response.headers.set('Cache-Control', PRIVATE_CACHE_CONTROL);
    return response;
  };
}

type ViewerHandler<Context> = Parameters<typeof viewerRoute<Context>>[0];
type Route<Context> = ReturnType<typeof viewerRoute<Context>>;

/**
 * `viewerRoute` for a read only this site's pages make: another site gets a
 * 403 before the session is read (`isSameOriginRequest`; the session cookie
 * is `SameSite=Lax`, so a sibling subdomain would still send it).
 */
export function ownPagesRoute<Context>(
  handler: ViewerHandler<Context>,
): Route<Context> {
  const route = viewerRoute(handler);
  return (req, context) =>
    isSameOriginRequest(req)
      ? route(req, context)
      : Promise.resolve(crossSiteRefused());
}

/** `ownPagesRoute` for admins only: a signed-in viewer who isn't one gets a 403 */
export function adminRoute<Context>(
  handler: ViewerHandler<Context>,
): Route<Context> {
  return ownPagesRoute((viewer, req, context) =>
    viewer.role === 'admin'
      ? handler(viewer, req, context)
      : Promise.resolve(privateJson({ error: 'Forbidden' }, 403)),
  );
}
