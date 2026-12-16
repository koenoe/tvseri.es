import type { NextRequest } from 'next/server';

import { viewerRoute } from '@/app/api/handlers';
import { SESSION_COOKIE_NAME } from '@/auth/cookies';

import { loadConnectionStatuses } from '@/lib/connections/loadStatuses';
import { extensionConnections } from '../_lib/extensionConnections';

const answer = viewerRoute(async (viewer) =>
  Response.json({
    // Whose answer it is: the extension keeps a service that didn't load
    // only from the same member's last answer
    account: viewer.id,
    ...extensionConnections(await loadConnectionStatuses(viewer.accessToken)),
  }),
);

/**
 * `GET /settings/connections`: the signed-in member's streaming services,
 * for the extension. Its popup and toolbar icon show what this says, not
 * what one browser linked, so every computer on the account shows the same.
 * Here, beside Settings, as its words are Your services' own (`rowSync`)
 * and an API route may not import a page's folders (`routeSeams.test.ts`).
 *
 * The extension's worker fetches it with the site's cookie (its host
 * permission makes the request same-site, so the `SameSite=Lax` cookie
 * goes), so `viewerRoute`, not `ownPagesRoute`: Chrome sends it as
 * `Sec-Fetch-Site: cross-site` or `none` by version, with or without an
 * `Origin`. A read only, without CORS headers, so no other site can read
 * the answer; `viewerRoute` makes it `private, no-store`.
 *
 * The proxy never runs before it (`proxy.ts`'s matcher, and why in
 * `proxyMatcher.test.ts`): a refresh rotates the refresh token, and Chrome
 * documents sending the cookie on this fetch, not keeping a Set-Cookie
 * that comes back, so a rotated cookie it dropped would sign the member
 * out. The cookie is read as it is (`readRouteSession`, read-only): an
 * expired access token, or a cookie that doesn't read, is a 503, never
 * signed out, and the extension keeps its last answer until a tvseri.es
 * page has refreshed the session (its ping asks again). Only a request
 * without the cookie is a 401, which the extension reads as no one signed
 * in.
 */
export async function GET(req: NextRequest): Promise<Response> {
  const res = await answer(req, undefined);
  if (res.status !== 401 || !req.cookies.has(SESSION_COOKIE_NAME)) {
    return res;
  }
  return Response.json(
    { error: 'Session temporarily unavailable' },
    {
      headers: { 'Cache-Control': 'private, no-store', 'Retry-After': '5' },
      status: 503,
    },
  );
}
