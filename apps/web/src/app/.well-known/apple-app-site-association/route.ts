import { cacheControlHeader } from '@tvseri.es/constants';

/** The iOS app: Team ID and bundle id, public by design */
const APP_ID = 'DKH28E327P.es.tvseri.app';

/**
 * Apple's association file for www (the apex redirects at CloudFront, and
 * Apple never follows a redirect for it, so the app's associated domains
 * name www). `webcredentials` lets the app's sign-in sheet catch its https
 * callback (`/sign-in/ios`). `applinks` claims only the paths the app
 * handles, widened slice by slice. Static, served from the CDN as JSON with
 * no redirect; Apple's own CDN caches it too.
 */

/**
 * The series pages (slice 2): `/{id}` and `/{id}/{slug}`. Apple's patterns
 * have no digit class, so one per first digit: a TMDB id never starts with
 * 0, and every first segment that starts with a digit is a series
 * (`reservedSegments`: no route of its own does)
 */
const SERIES_PAGES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(
  (digit) => ({ '/': `/${digit}*`, comment: 'A series page' }),
);

const ASSOCIATION = {
  applinks: { details: [{ appIDs: [APP_ID], components: SERIES_PAGES }] },
  webcredentials: { apps: [APP_ID] },
};

export function GET(): Response {
  return Response.json(ASSOCIATION, {
    headers: { 'Cache-Control': cacheControlHeader('short') },
  });
}
