import type { AppBroughtIn } from '@tvseri.es/schemas';

import { loadBroughtInFeed } from '@/lib/connections/broughtInFeed';

import { appRoute } from '../../_lib/appRoute';

/**
 * `GET /api/app/me/brought-in?cursor=`: Brought in, every sync's and Plex's
 * watches in one timeline, newest first (History's `?from=services`). The
 * viewer's own, so it reads their History as its owner.
 */
export const GET = appRoute(
  (viewer, req): Promise<AppBroughtIn> =>
    loadBroughtInFeed({
      accessToken: viewer.accessToken,
      cursor: req.nextUrl.searchParams.get('cursor'),
      userId: viewer.id,
    }),
);
