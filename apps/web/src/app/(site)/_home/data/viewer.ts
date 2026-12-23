import 'server-only';

import type { LibraryIds, Toy } from '@tvseri.es/schemas';
import { isIfYouLikedDay } from '@tvseri.es/utils';
import { cache } from 'react';

import type { ViewerContext } from '@/auth/viewerContext';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { resolveRegion } from '@/lib/geo';
import { getOwnPaths } from '@/lib/home/connectedByData';
import { homeSources } from '@/lib/home/loaders';
import { type HomeRows, planHome } from '@/lib/home/rows';
import { startOf } from '@/lib/home/viewerPaths';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import {
  continueShowIds,
  getIfYouLiked,
  readAsViewer,
  readBecauseYouWatched,
  readBingeWalls,
  readMoreGenre,
  readThisWeek,
} from './personal';
import { within } from './within';

/**
 * How long the shared rows wait for the library and Continue watching's
 * shows before they draw without them (unfiltered, nothing claimed), and
 * the toy slot for If you liked before it draws the toy: far under the
 * reads' own 10 s timeout, so a slow read never holds the page behind its
 * placeholders
 */
const PLAN_WAIT_MS = 3000;
/**
 * How long What to binge waits for the viewer's own part before it draws
 * everyone's: less than the plan's wait, as If you liked waits behind it
 */
const BINGE_WALL_WAIT_MS = 2000;

/**
 * A signed-in viewer's Home, planned per request (never in a `use cache`
 * scope): the same shared reads as the signed-out page, their library (one
 * read, `/me/library-ids`) and their own rows in their places. Every read is
 * started once here and shared by every section (`cache`, and `apiFetch`
 * dedupes the GETs the rows themselves make: Continue watching's).
 */
const viewerRows = cache(
  (accessToken: string, day: string, region: string): HomeRows => {
    const shared = homeSources(day);
    const library = within<LibraryIds | null>(
      fetchLibraryIds(accessToken),
      PLAN_WAIT_MS,
      null,
    );
    // a cold Connected by search can take the read's whole timeout: the toy
    // waits for it as long as for the library, then plans the day's paths
    const ownPaths = within(
      Promise.all([shared.toy, library]).then(([toy, ids]) =>
        ids && isConnectedBy(toy)
          ? getOwnPaths(ids, day, sharedStart(toy))
          : [],
      ),
      PLAN_WAIT_MS,
      [],
    );
    return planHome(shared, {
      becauseYouWatched: readBecauseYouWatched(accessToken, day),
      bingeWall: within(
        readBingeWalls(accessToken, day),
        BINGE_WALL_WAIT_MS,
        [],
      ),
      continueWatching: within(continueShowIds(accessToken), PLAN_WAIT_MS, []),
      ifYouLiked: isIfYouLikedDay(day) ? getIfYouLiked(accessToken, day) : null,
      inTime: (plan, fallback) => within(plan, PLAN_WAIT_MS, fallback),
      library,
      moreGenre: readMoreGenre(accessToken),
      ownPaths,
      thisWeek: within(
        readThisWeek(accessToken, region).then((items) =>
          items.map((item) => item.seriesId),
        ),
        PLAN_WAIT_MS,
        [],
      ),
    });
  },
);

type ConnectedBy = Extract<Toy, Readonly<{ kind: 'connected-by' }>>;

const isConnectedBy = (toy: Toy | null | Unavailable): toy is ConnectedBy =>
  !!toy && !isUnavailable(toy) && toy.kind === 'connected-by';

const sharedStart = (toy: ConnectedBy) =>
  toy.paths[0] ? startOf(toy.paths[0])?.id : undefined;

/**
 * The signed-in viewer's own rows; null signed out. Throws when the
 * viewer's profile can't be read (`readAsViewer`): a personal row shows its
 * failed state.
 */
export const getViewerRows = (
  ctx: ViewerContext | null,
  day: string,
): Promise<HomeRows | null> => {
  // where the viewer is, resolved once for every row's reads (observed
  // here: signed out, the read below never asks for it)
  const region = resolveRegion();
  region.catch(() => undefined);
  return readAsViewer(ctx, async (accessToken) =>
    viewerRows(accessToken, day, await region),
  );
};
