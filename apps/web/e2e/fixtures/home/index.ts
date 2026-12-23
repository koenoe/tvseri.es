import { BINGE_WALL_ROUTES } from './bingeWall.ts';
import { TOP_PICKS, TRENDING } from './core.ts';
import { MEMBER_LIBRARY, memberSpotlightLines } from './library.ts';
import { NEW_THIS_WEEK_ROUTES } from './newThisWeek.ts';
import { PERSONAL_ROUTES } from './personal.ts';
import { PREMIERES_ROUTES } from './premieres.ts';
import { ok, type StubRoute } from './routes.ts';
import { STILLS_ROUTES } from './stills.ts';
import { VIEWERS } from './viewer.ts';
import { WHATS_ON_ROUTES } from './whatsOn.ts';

export { viewerFromAuthorization } from './viewer.ts';

/**
 * Every route the home page reads, by path, but `/collection/top-rated`:
 * Discover's All-time favourites reads it too (`stub-api/fixtures/__top-rated.ts`)
 */
export const HOME_ROUTES: Readonly<Record<string, StubRoute>> = {
  '/collection/most-popular-this-month': () => ok(TOP_PICKS),
  '/collection/trending': () => ok(TRENDING),
  '/me': (_url, viewer) => {
    const user = VIEWERS.find((item) => item.key === viewer)?.user;
    return user ? ok(user) : { body: { message: 'Unauthorized' }, status: 401 };
  },
  '/me/home/spotlight-lines': (_url, viewer) =>
    viewer === 'member'
      ? ok({ lines: memberSpotlightLines() })
      : viewer === 'new'
        ? ok({ lines: {} })
        : { body: { message: 'Unauthorized' }, status: 401 },
  '/me/library-ids': (_url, viewer) =>
    viewer === 'member'
      ? ok(MEMBER_LIBRARY)
      : viewer === 'new'
        ? ok({ favorites: [], inProgress: [], watched: [], watchlist: [] })
        : { body: { message: 'Unauthorized' }, status: 401 },
  ...BINGE_WALL_ROUTES,
  ...NEW_THIS_WEEK_ROUTES,
  ...PREMIERES_ROUTES,
  ...STILLS_ROUTES,
  ...WHATS_ON_ROUTES,
  ...PERSONAL_ROUTES,
};
