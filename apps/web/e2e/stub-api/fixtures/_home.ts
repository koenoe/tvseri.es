import {
  HOME_ROUTES,
  viewerFromAuthorization,
} from '../../fixtures/home/index.ts';
import type { StubRoute } from '../types';

/**
 * Home: its fixture shows, served from `e2e/fixtures/home`. Home's trending
 * ten (with backdrops and logos for the spotlight) also answer
 * `/collection/trending` for the 404's posters.
 */

/** The viewer's own read no other area's fixtures answer: What to binge's */
const HOME_ONLY = '/me/home/binge-wall';

export const routes: readonly StubRoute[] = [
  ...Object.entries(HOME_ROUTES).map(
    ([path, route]): StubRoute => ({
      handle: ({ headers, path: pathname, query }) => {
        const url = new URL(`http://stub${pathname}?${query.toString()}`);
        const viewer = viewerFromAuthorization(headers.authorization)?.key;
        // A signed-in viewer of another area's fixtures (settings, show):
        // let their own `/me…` routes answer.
        if (
          !viewer &&
          headers.authorization &&
          path.startsWith('/me') &&
          path !== HOME_ONLY
        ) {
          return undefined;
        }
        const reply = route(url, viewer);
        return { body: reply.body, status: reply.status };
      },
      path,
    }),
  ),
];
