import { cacheControlHeader, IOS_APP_ID } from '@tvseri.es/constants';

/**
 * Apple's association file for www (the apex redirects at CloudFront, and
 * Apple never follows a redirect for it, so the app's associated domains
 * name www; passkeys' `webcredentials:tvseri.es` is answered at the apex by
 * its own CloudFront function, infra/apexFunction.ts). `webcredentials`
 * here lets the app's sign-in sheet catch its https callback
 * (`/sign-in/ios`). `applinks` claims no path yet: a path opens
 * the app only once the app handles it, widened slice by slice. Static,
 * served from the CDN as JSON with no redirect; Apple's own CDN caches it
 * too.
 */
const ASSOCIATION = {
  applinks: { details: [{ appIDs: [IOS_APP_ID], components: [] }] },
  webcredentials: { apps: [IOS_APP_ID] },
};

export function GET(): Response {
  return Response.json(ASSOCIATION, {
    headers: { 'Cache-Control': cacheControlHeader('short') },
  });
}
