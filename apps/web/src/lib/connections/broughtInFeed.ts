import 'server-only';

import {
  type AppBroughtIn,
  type ConnectionService,
  episodeCode,
  serviceOfSource,
  type WatchSource,
} from '@tvseri.es/schemas';

import { APP_NAMES } from '@/components/brand/appNames';
import { appService } from '@/lib/connections/services/app';
import { PLEX_APP_COLOURS } from '@/lib/connections/services/plexColours';
import { loadHistoryPage } from '@/lib/profile/pages';

/** A page's rows: the panel shows a screen or two of them */
export const BROUGHT_IN_PAGE = 40;

export const BROUGHT_IN_WORDS = {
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
 * Brought in (`passes-spec` §1.4): every sync's and Plex's watches in one
 * timeline, newest first, read from History as its owner (`?from=services`).
 * The rail on the web and the app's panel alike.
 */
export async function loadBroughtInFeed({
  accessToken,
  cursor,
  userId,
}: Readonly<{
  accessToken: string;
  cursor: string | null;
  userId: string;
}>): Promise<AppBroughtIn> {
  const page = await loadHistoryPage({
    accessToken,
    cursor,
    from: 'services',
    limit: BROUGHT_IN_PAGE,
    userId,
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
    ...BROUGHT_IN_WORDS,
    items,
    nextCursor: page.nextCursor,
    services: apps.map((id) => ({
      brand: brandOf(id),
      id,
      name: APP_NAMES[id],
    })),
  };
}
