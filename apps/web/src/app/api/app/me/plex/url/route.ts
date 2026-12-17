import type { AppPlexUrl } from '@tvseri.es/schemas';

import { plexUrlFor } from '@/lib/connections/writes';

import { appError, appRoute } from '../../../_lib/appRoute';

/**
 * `POST /api/app/me/plex/url`: the whole webhook URL, for Show and Copy,
 * the web's `revealPlexUrl`. The token is a bearer secret: a POST, so the
 * answer is `no-store` and never revalidated or kept by the app's URL
 * cache; never logged. 404 when no URL was created.
 */
export const POST = appRoute(async (viewer): Promise<AppPlexUrl | Response> => {
  const url = await plexUrlFor(viewer);
  return url === null ? appError('NotFound', 404) : { url };
});
