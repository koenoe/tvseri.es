import { cacheControlHeader } from '@tvseri.es/constants';

/** The iOS app: Team ID and bundle id, public by design */
const APP_ID = 'DKH28E327P.es.tvseri.app';

/**
 * Apple's association file for www (the apex redirects at CloudFront, and
 * Apple never follows a redirect for it, so the app's associated domains
 * name www). `webcredentials` lets the app's sign-in sheet catch its https
 * callback (`/sign-in/ios`). `applinks` claims no path yet: a path opens
 * the app only once the app handles it, widened slice by slice. Static,
 * served from the CDN as JSON with no redirect; Apple's own CDN caches it
 * too.
 */
const ASSOCIATION = {
  applinks: { details: [{ appIDs: [APP_ID], components: [] }] },
  webcredentials: { apps: [APP_ID] },
};

export function GET(): Response {
  return Response.json(ASSOCIATION, {
    headers: { 'Cache-Control': cacheControlHeader('short') },
  });
}
