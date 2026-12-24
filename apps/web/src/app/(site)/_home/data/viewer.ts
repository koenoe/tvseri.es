import 'server-only';

import type { LibraryIds } from '@tvseri.es/schemas';
import { cache } from 'react';

import type { ViewerContext } from '@/auth/viewerContext';
import { resolveRegion } from '@/lib/geo';
import { homeSources } from '@/lib/home/loaders';
import {
  readBecauseYouWatched,
  readBingeWalls,
  readMoreGenre,
} from '@/lib/home/personalReads';
import { type HomeRows, planHome } from '@/lib/home/rows';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import { continueShowIds, readAsViewer, readThisWeek } from './personal';
import { within } from './within';

/**
 * How long the shared rows wait for the library and Continue watching's
 * shows before they draw without them (unfiltered, nothing claimed), and What
 * to binge for the viewer's own part before it draws everyone's (nothing waits
 * behind it): far under the reads' own 10 s timeout, so a slow read never holds the page
 * behind its placeholders
 */
const PLAN_WAIT_MS = 3000;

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
    return planHome(shared, {
      becauseYouWatched: readBecauseYouWatched(accessToken, day),
      bingeWall: within(readBingeWalls(accessToken, day), PLAN_WAIT_MS, []),
      continueWatching: within(continueShowIds(accessToken), PLAN_WAIT_MS, []),
      library,
      moreGenre: readMoreGenre(accessToken),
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
