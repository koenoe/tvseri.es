import type { AppHome } from '@tvseri.es/schemas';
import { publicAppRoute } from '../_lib/appRoute';
import { homeLife, sharedHome } from '../_lib/home/homeAnswer';

/**
 * Home's one request: the web page's sections in its order (`HOME_SLOTS`),
 * planned by the page's own cached reads, as words. Signed out it is the
 * same for everyone, so the CDN keeps it until midnight (`homeLife`).
 */
export const GET = publicAppRoute(
  homeLife,
  async (): Promise<AppHome> => sharedHome(),
);
