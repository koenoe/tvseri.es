import type { AppHome } from '@tvseri.es/schemas';

import { publicAppRoute } from '../_lib/appRoute';
import { homeLife, sharedHome } from '../_lib/home/homeAnswer';

/**
 * Home's one request: the web page's sections in its order (`HOME_SLOTS`),
 * planned by the page's own cached reads, as words. It is the same for
 * everyone, so the CDN keeps it until midnight (`homeLife`).
 *
 * TODO(app home, signed in): a member gets the same sections for now. Their
 * rows go in an `appRoute` at `/home/me`, as the series page's viewer parts
 * do (a public read never sees a viewer). Their Home is the page's
 * signed-in plan (`getViewerRows` and the personal slots into
 * `resolveHome`): their rows
 * without what they finished, and Continue watching or Get started, This
 * week for you, Because you watched, More {genre}, If you liked. It waits
 * for those sections' words, which partly live in components and in "now"
 * (the Up next tile's "Last watched Wed", the tickets' countdowns).
 */
export const GET = publicAppRoute(
  homeLife,
  async (): Promise<AppHome> => sharedHome(),
);
