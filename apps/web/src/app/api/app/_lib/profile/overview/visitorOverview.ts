import 'server-only';

import type {
  LibraryIds,
  Overview,
  TasteMatchResponse,
} from '@tvseri.es/schemas';
import { knownColorOrEmpty } from '@tvseri.es/utils';
import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';
import { logoRatioOf } from '@/lib/home/slide';
import { isNewToViewer } from '@/lib/marking/librarySets';
import { readCount } from '@/lib/profile/counts';
import { visitorFacts } from '@/lib/profile/heroCopy';
import { optionalProfileRead } from '../profileUser';
import {
  type ListPage,
  shelfTotal,
  showOf,
  type VisitorOverview,
} from './lane';
import { bothWatchBlock, matchBlock, tasteSplitBlock } from './visitorMatch';

/** What a visitor sees of the member, and what the two share */
export async function visitorOverview(
  viewer: ViewerContext,
  ownerId: string,
  ownerUsername: string,
  overview: Overview | null,
  viewerLibrary: LibraryIds | null,
): Promise<VisitorOverview> {
  const [matchRaw, watchlistRaw, watchlistTotal] = await Promise.all([
    optionalProfileRead(
      apiFetch<TasteMatchResponse>('/user/:id/match', {
        accessToken: viewer.accessToken,
        params: { id: ownerId },
      }),
    ),
    optionalProfileRead(
      apiFetch<ListPage>('/user/:id/list/:list', {
        accessToken: viewer.accessToken,
        params: { id: ownerId, list: 'watchlist' },
        query: { limit: 5 },
      }),
    ),
    // the head says the shelf's total, as the web's and the Library's do
    optionalProfileRead(readCount(ownerId, 'watchlist')),
  ]);

  const upNext = overview?.upNext ?? [];
  const headItem = upNext[0];
  const headSeries = headItem ? await showOf(headItem.seriesId) : null;

  const watchingNow: VisitorOverview['watchingNow'] = headItem
    ? {
        backdrop: headSeries?.backdropImage ?? '',
        backdropColor: knownColorOrEmpty(headSeries?.backdropColor),
        code: headItem.code,
        episodeTitle: headItem.episodeTitle ?? '',
        facts: headSeries
          ? visitorFacts(headSeries, headItem.runtime).map((f) => f.text)
          : [],
        isNewToYou:
          viewerLibrary !== null &&
          isNewToViewer(viewerLibrary, headItem.seriesId),
        logo: headSeries?.titleTreatmentImage ?? '',
        logoRatio: headSeries ? logoRatioOf(headSeries) : null,
        onWatchlist:
          viewerLibrary?.watchlist.includes(headItem.seriesId) ?? false,
        poster: headItem.posterImage,
        seriesId: headItem.seriesId,
        slug: headItem.slug,
        title: headItem.title,
      }
    : null;

  // Also watching
  const sharedIds = new Set(matchRaw?.match.sharedShows.map((s) => s.id));
  const alsoItems = upNext
    .slice(1)
    .filter(
      (item) =>
        !sharedIds.has(item.seriesId) &&
        !(viewerLibrary?.inProgress.includes(item.seriesId) ?? false),
    )
    .slice(0, 2)
    .map((item) => ({
      backdropColor: '',
      canAddWatchlist: !(
        viewerLibrary?.watched.includes(item.seriesId) ?? false
      ),
      isNewToYou:
        viewerLibrary !== null && isNewToViewer(viewerLibrary, item.seriesId),
      lastWatchedAt: item.lastWatchedAt,
      lastWatchedCode: item.lastWatchedCode,
      onWatchlist: viewerLibrary?.watchlist.includes(item.seriesId) ?? false,
      poster: item.posterImage,
      seriesId: item.seriesId,
      slug: item.slug,
      title: item.title,
    }));

  const watchlistItems = (watchlistRaw?.items ?? []).slice(0, 5);
  return {
    alsoWatching: { items: alsoItems },
    bothWatch: bothWatchBlock(matchRaw),
    match: matchRaw && matchBlock(matchRaw, ownerUsername, viewerLibrary),
    tasteSplit: tasteSplitBlock(matchRaw, ownerUsername),
    watchingNow,
    watchlist: {
      count: shelfTotal(watchlistTotal, watchlistItems.length),
      posters: watchlistItems.map((i) => ({
        backdropColor: '',
        poster: i.posterImage,
        seriesId: i.id,
        slug: i.slug,
        title: i.title,
      })),
    },
  };
}
