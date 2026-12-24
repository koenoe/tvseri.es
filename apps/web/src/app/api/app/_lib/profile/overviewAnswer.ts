import 'server-only';

import type {
  AppProfileOverview,
  Overview,
  WatchedItem,
} from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';
import { resolveRegionFromParam } from '@/lib/geo';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import { readCount } from '@/lib/profile/counts';
import { readFollowState } from '@/lib/profile/follow';

import { optionalRead } from '../optionalRead';
import { favouritesLane } from './overview/favourites';
import type { ListPage } from './overview/lane';
import { ownerOverview } from './overview/ownerOverview';
import { recentlyWatchedLane } from './overview/recentlyWatched';
import { visitorOverview } from './overview/visitorOverview';
import { yearSoFarLane } from './overview/yearSoFar';
import { buildProfileIdentity, requireAppProfile } from './profileUser';

type WatchedPage = Readonly<{ items: ReadonlyArray<WatchedItem> }>;

/**
 * `GET /api/app/u/[username]/overview`: complete profile Overview answer
 * (identity + owner or visitor lanes, favourites accordion, recently watched,
 * and year so far).
 */
export async function answerProfileOverview(
  viewer: ViewerContext,
  username: string,
  regionParam: string | null,
): Promise<AppProfileOverview> {
  const resolved = await requireAppProfile(viewer, username);
  const { isOwner, user } = resolved;
  const now = Date.now();
  // The owner's saved country, else where the phone is: services and
  // air dates follow the region saved (`PUT /me/watch-providers`)
  const region = resolveRegionFromParam(
    isOwner ? await viewer.user() : null,
    regionParam,
  );

  const [
    follow,
    overviewRaw,
    favouritesRaw,
    recentRaw,
    viewerLibrary,
    yearSoFar,
    favouritesTotal,
  ] = await Promise.all([
    isOwner
      ? null
      : optionalRead(readFollowState(viewer.accessToken, viewer.id, user.id)),
    optionalRead(
      isOwner
        ? apiFetch<Overview>('/me/overview', {
            accessToken: viewer.accessToken,
            query: { region },
          })
        : apiFetch<Overview>('/user/:id/overview', {
            accessToken: viewer.accessToken,
            params: { id: user.id },
          }),
    ),
    optionalRead(
      apiFetch<ListPage>('/user/:id/list/:list', {
        accessToken: viewer.accessToken,
        params: { id: user.id, list: 'favorites' },
        query: { include: 'facts', limit: 5 },
      }),
    ),
    optionalRead(
      apiFetch<WatchedPage>('/user/:id/watched', {
        accessToken: viewer.accessToken,
        params: { id: user.id },
        query: { limit: 100 },
      }),
    ),
    isOwner
      ? Promise.resolve(null)
      : optionalRead(fetchLibraryIds(viewer.accessToken)),
    yearSoFarLane(user.id, now),
    // the head says the shelf's total, as the web's and the Library's do
    optionalRead(readCount(user.id, 'favourites')),
  ]);

  const [identity, favourites, owner, visitor] = await Promise.all([
    buildProfileIdentity(user, {
      follow,
      isOwner,
      overview: overviewRaw,
    }),
    favouritesLane({
      isOwner,
      now,
      page: favouritesRaw,
      total: favouritesTotal,
      userId: user.id,
      viewer,
      viewerLibrary,
    }),
    isOwner ? ownerOverview(viewer, region, overviewRaw, now) : null,
    isOwner
      ? null
      : visitorOverview(
          viewer,
          user.id,
          user.username,
          overviewRaw,
          viewerLibrary,
        ),
  ]);

  return {
    favourites,
    identity,
    owner,
    // null when the history didn't load
    recentlyWatched:
      recentRaw && recentlyWatchedLane(recentRaw.items, isOwner, viewerLibrary),
    visitor,
    yearSoFar,
  };
}
