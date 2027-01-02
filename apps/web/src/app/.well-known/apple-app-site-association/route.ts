import { cacheControlHeader, IOS_APP_ASSOCIATION } from '@tvseri.es/constants';

/**
 * Apple's association file for www: what it says and why is
 * `IOS_APP_ASSOCIATION`'s. Static, served from the CDN as JSON with no
 * redirect (Apple never follows one for it); the apex answers the same file
 * itself (infra/apexFunction.ts).
 */
export function GET(): Response {
  return Response.json(IOS_APP_ASSOCIATION, {
    headers: { 'Cache-Control': cacheControlHeader('short') },
  });
}
