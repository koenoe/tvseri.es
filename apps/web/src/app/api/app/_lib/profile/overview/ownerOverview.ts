import 'server-only';

import type { AppSetup, Circle, Ledger, Overview } from '@tvseri.es/schemas';
import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import { SAVED_LIMIT } from '@/lib/profile/startDeck';
import { readSetup } from '@/lib/welcome/account';
import { setupFor } from '@/lib/welcome/viewerSetup';
import { buildLedgerAnswer } from '../ledgerAnswer';
import { optionalProfileRead, readTrendingOrNull } from '../profileUser';
import { almostDoneLane } from './almostDone';
import { catchingUpLane } from './catchingUp';
import { circleLane } from './circle';
import { comingUpLane } from './comingUp';
import type { ListPage, OwnerOverview } from './lane';
import { outNowLane } from './outNow';
import { pickOneLane } from './pickOne';
import { borrowedFor, upNextLane } from './upNext';

/**
 * The owner's Finish setting up (`setupFor`): no `GET /me/setup` once their
 * profile says it's closed for good. The overview reads no connections, so
 * one connected now but never stamped still asks.
 */
async function ownerSetup(
  viewer: ViewerContext,
  region: string,
): Promise<AppSetup | null> {
  const user = await viewer.user();
  return user
    ? setupFor({ region, user }, () =>
        optionalProfileRead(readSetup(viewer.accessToken)),
      )
    : null;
}

/** The owner's lanes: one whose read failed is null (its failed block), never empty */
export async function ownerOverview(
  viewer: ViewerContext,
  region: string,
  overview: Overview | null,
  now: number,
): Promise<OwnerOverview> {
  const token = viewer.accessToken;

  const [setup, circleRaw, ledgerRaw, watchlistRaw, ownerLibrary, trendingRaw] =
    await Promise.all([
      ownerSetup(viewer, region),
      optionalProfileRead(
        apiFetch<Circle>('/me/circle', { accessToken: token }),
      ),
      optionalProfileRead(
        apiFetch<Ledger>('/me/ledger', { accessToken: token }),
      ),
      optionalProfileRead(
        apiFetch<ListPage>('/user/:id/list/:list', {
          accessToken: token,
          params: { id: viewer.id, list: 'watchlist' },
          query: { include: 'facts', limit: SAVED_LIMIT },
        }),
      ),
      optionalProfileRead(fetchLibraryIds(token)),
      readTrendingOrNull(),
    ]);
  const ledgerShows = ledgerRaw?.shows.slice(0, 4) ?? [];
  // Pick one leaves out every pick Up next borrows
  const borrowed = borrowedFor(overview, circleRaw, trendingRaw);
  const [upNext, circle, active, pickOne] = await Promise.all([
    overview && upNextLane(overview, borrowed, now),
    circleRaw && circleLane(circleRaw),
    // the first of the ledger's series is open
    ledgerShows[0] ? buildLedgerAnswer(token, ledgerShows[0]) : null,
    pickOneLane({
      borrowedIds: borrowed.map(({ id }) => id),
      circle: circleRaw,
      library: ownerLibrary,
      trending: trendingRaw,
      watchlist: watchlistRaw?.items ?? [],
    }),
  ]);

  return {
    almostDone: overview && almostDoneLane(overview),
    catchingUp: overview && catchingUpLane(overview),
    circle,
    comingUp: overview && comingUpLane(overview, now),
    outNow: overview && outNowLane(overview, now),
    paused: overview && {
      items: overview.paused.map((item) => ({
        backdropColor: '',
        code: item.lastWatchedCode,
        lastWatchedAt: item.lastWatchedAt,
        poster: item.posterImage,
        seriesId: item.seriesId,
        slug: item.slug,
        title: item.title,
      })),
    },
    pickOne,
    seasonLedger: ledgerRaw && {
      active,
      shows: ledgerShows.map((s) => ({
        openCount: s.missingCount,
        poster: s.posterImage,
        seriesId: s.seriesId,
        slug: s.slug,
        title: s.title,
      })),
    },
    setup,
    upNext,
  };
}
