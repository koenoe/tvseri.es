import {
  type AppBroughtIn,
  type ConnectionService,
  episodeCode,
  serviceOfSource,
  type WatchSource,
} from '@tvseri.es/schemas';

import { APP_NAMES } from '@/components/brand/appNames';
import { appService, PLEX_APP_COLOURS } from '@/lib/connections/services/app';
import { loadHistoryPage } from '@/lib/profile/pages';

import { appRoute } from '../../_lib/appRoute';

/** A page's rows: the panel shows a screen or two of them */
const PAGE = 40;

const WORDS = {
  empty: 'What your services bring in shows here, newest first.',
  title: 'Brought in',
} as const;

type App = ConnectionService | 'plex';

const appOf = (source: WatchSource | undefined): App | null =>
  source === undefined
    ? null
    : source === 'plex'
      ? 'plex'
      : serviceOfSource(source);

const brandOf = (app: App) =>
  app === 'plex' ? PLEX_APP_COLOURS.brand : appService(app).colours.brand;

/**
 * `GET /api/app/me/brought-in?cursor=`: Brought in, every sync's and Plex's
 * watches in one timeline, newest first (History's `?from=services`). The
 * viewer's own, so it reads their History as its owner.
 */
export const GET = appRoute(async (viewer, req): Promise<AppBroughtIn> => {
  const page = await loadHistoryPage({
    accessToken: viewer.accessToken,
    cursor: req.nextUrl.searchParams.get('cursor'),
    from: 'services',
    limit: PAGE,
    userId: viewer.id,
  });
  const items = page.items.flatMap((item) => {
    const service = appOf(item.source);
    return service
      ? [
          {
            at: item.watchedAt,
            code: episodeCode(item),
            episode: item.episodeNumber,
            poster: item.posterImage ?? null,
            season: item.seasonNumber,
            seriesId: item.seriesId,
            service,
            title: item.title,
          },
        ]
      : [];
  });
  const apps = [...new Set(items.map(({ service }) => service))];
  return {
    ...WORDS,
    items,
    nextCursor: page.nextCursor,
    services: apps.map((id) => ({
      brand: brandOf(id),
      id,
      name: APP_NAMES[id],
    })),
  };
});
