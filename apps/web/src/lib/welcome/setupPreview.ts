import 'server-only';

import { PLEX_WATCH_PROVIDER } from '@tvseri.es/constants';
import type {
  AppSetup,
  AppSetupService,
  SetupPart,
  SetupStatus,
  WatchProvider,
} from '@tvseri.es/schemas';
import {
  buildLogoImageUrl,
  CONNECTION_PROVIDERS,
  sameService,
} from '@tvseri.es/utils';

import { isUnavailable } from '@/lib/cache/unavailable';
import { connectOrder } from '@/lib/connections/connectOrder';
import { loadTopRatedShows } from '@/lib/series/topRated';
import { loadTrendingShows } from '@/lib/series/trending';
import { currentService, toService } from '@/lib/watchProviders/appService';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
import { streamingServices } from '@/lib/watchProviders/streamingServices';

import { nextSetupPart, setupAnswer } from './setup';

const PREVIEW_POSTER_COUNT = 3;
/** The services stage's grid: three by two */
const PREVIEW_SERVICE_COUNT = 6;
/** The history stage's stack: two services that sync, then Plex */
const PREVIEW_SYNC_COUNT = 2;

/** What the card knows about the member besides their setup */
export type SetupViewer = Readonly<{
  handle?: string | null;
  /** Their services (Your services), in their order */
  picked: ReadonlyArray<WatchProvider>;
  /** Where their services are listed: their country, else where they are */
  region: string;
}>;

/**
 * Up to three real cached poster URLs for Finish setting up's preview stage
 * (`watching` reads cached trending, `watched` cached top-rated; other steps
 * draw services or the handle pill and need none). Quiet on outage.
 */
export async function loadSetupPosters(
  next: SetupPart,
): Promise<ReadonlyArray<string>> {
  if (next !== 'watching' && next !== 'watched') {
    return [];
  }
  const shows =
    next === 'watching'
      ? await loadTrendingShows().catch(() => null)
      : await loadTopRatedShows().catch(() => null);
  if (!shows || isUnavailable(shows) || !Array.isArray(shows)) {
    return [];
  }
  const posters: string[] = [];
  for (const show of shows) {
    if (show.posterImage) {
      posters.push(show.posterImage);
      if (posters.length === PREVIEW_POSTER_COUNT) {
        break;
      }
    }
  }
  return posters;
}

/** A service the API names itself (a sync's, Plex), its logo built as the API builds it */
const ownService = (
  provider: Readonly<{ id: number; logoPath: string; name: string }>,
  picked: ReadonlyArray<WatchProvider>,
): AppSetupService => ({
  ...toService({
    id: provider.id,
    logo: buildLogoImageUrl(provider.logoPath),
    logoPath: provider.logoPath,
    name: provider.name,
  }),
  picked: picked.some((own) => sameService(own, provider)),
});

/**
 * The services step's grid: the member's own services when they have any
 * (ticked), else the region's most popular, in the picker's and Settings'
 * order (`streamingServices` over the cached region list: no TMDB call of
 * its own). Quiet on outage: the art then draws no services.
 */
async function servicesStage({
  picked,
  region,
}: SetupViewer): Promise<ReadonlyArray<AppSetupService>> {
  const listed = await loadRegionProviders(region)
    .then(streamingServices)
    .catch(() => []);
  const shown =
    picked.length > 0
      ? picked.map((saved) => currentService(saved, listed))
      : listed;
  return shown.slice(0, PREVIEW_SERVICE_COUNT).map((provider) => ({
    ...toService(provider),
    picked: picked.length > 0,
  }));
}

/**
 * The history step's stack: the first services that sync, in the order the
 * step offers them (`connectOrder`, the member's own first), then Plex.
 * The API's own entries: nothing is read.
 */
const historyStage = ({
  picked,
}: SetupViewer): ReadonlyArray<AppSetupService> => [
  ...connectOrder(picked, { manual: false })
    .slice(0, PREVIEW_SYNC_COUNT)
    .map((service) => ownService(CONNECTION_PROVIDERS[service], picked)),
  ownService(PLEX_WATCH_PROVIDER, picked),
];

/** The services the card's art draws for its step (none for the poster and handle steps) */
export async function loadSetupServices(
  next: SetupPart,
  viewer: SetupViewer,
): Promise<ReadonlyArray<AppSetupService>> {
  switch (next) {
    case 'services':
      return servicesStage(viewer);
    case 'history':
      return historyStage(viewer);
    default:
      return [];
  }
}

/**
 * Resolves a raw `SetupStatus` into an `AppSetup` answer with its preview
 * art (posters or services) in one canonical helper shared by web
 * Home/Profile and `/api/app/*`.
 */
export async function resolveSetupAnswer(
  status: SetupStatus | null,
  viewer: SetupViewer,
): Promise<AppSetup | null> {
  if (!status || status.hidden) {
    return null;
  }
  const next = nextSetupPart(status);
  const [posters, services] = await Promise.all([
    loadSetupPosters(next),
    loadSetupServices(next, viewer),
  ]);
  return setupAnswer(status, { handle: viewer.handle, posters, services });
}
