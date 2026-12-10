import type { AppDiscover } from '@tvseri.es/schemas';

import { publicAppRoute } from '../_lib/appRoute';
import { discoverAnswer } from '../_lib/discover/discoverAnswer';

/**
 * Discover's hub as the web draws it, the same for everyone. Kept by the
 * CDN for the `short` life, the shortest of its reads (Go deeper and the
 * all-time favourites; the counts are `medium`, the logos `long`), as the
 * web's hub keeps them; the outage life when a part of it couldn't be read.
 * `?region=GB` (the device's) words the region's line: the query is part of
 * the CDN's key, as the series page's.
 */
export const GET = publicAppRoute(
  'short',
  async (req): Promise<AppDiscover> =>
    discoverAnswer(req.nextUrl.searchParams.get('region')),
);
