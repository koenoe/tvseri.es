import type { AppDiscover } from '@tvseri.es/schemas';

import { publicAppRoute } from '../_lib/appRoute';
import { discoverAnswer } from '../_lib/discover/discoverAnswer';

/**
 * Discover's hub as the web draws it, the same for everyone. Kept by the
 * CDN for the `short` life, the shortest of its reads (Go deeper and the
 * all-time favourites; the counts are `medium`, the logos `long`), as the
 * web's hub keeps them; the outage life when a part of it couldn't be read.
 */
export const GET = publicAppRoute(
  'short',
  async (): Promise<AppDiscover> => discoverAnswer(),
);
