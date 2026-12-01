import {
  APPLE_TV_WATCH_PROVIDER,
  BBC_IPLAYER_WATCH_PROVIDER,
  DISNEY_PLUS_WATCH_PROVIDER,
  HBO_MAX_WATCH_PROVIDER,
  NETFLIX_WATCH_PROVIDER,
  PARAMOUNT_PLUS_WATCH_PROVIDER,
  PLEX_WATCH_PROVIDER,
  PRIME_VIDEO_WATCH_PROVIDER,
} from '@tvseri.es/constants';
import {
  type ConnectionService,
  serviceOfSource,
  type WatchSource,
} from '@tvseri.es/schemas';
import { generateTmdbImageUrl } from '@tvseri.es/utils';

import { APP_NAMES } from '@/components/brand/appNames';

/**
 * How a watch's source reads everywhere it shows (History's rows and
 * Came from, the show's history sheet, the episode modal): its words, its
 * 16px logo and where the owner's tag goes.
 */

/** The logo each source's writes carry as their provider (TMDB's square logos) */
const LOGO_PATHS: Readonly<Record<ConnectionService | 'plex', string>> = {
  appletv: APPLE_TV_WATCH_PROVIDER.logoPath,
  bbc: BBC_IPLAYER_WATCH_PROVIDER.logoPath,
  disney: DISNEY_PLUS_WATCH_PROVIDER.logoPath,
  hbomax: HBO_MAX_WATCH_PROVIDER.logoPath,
  netflix: NETFLIX_WATCH_PROVIDER.logoPath,
  paramount: PARAMOUNT_PLUS_WATCH_PROVIDER.logoPath,
  plex: PLEX_WATCH_PROVIDER.logoPath,
  prime: PRIME_VIDEO_WATCH_PROVIDER.logoPath,
};

/** The app a source is managed in (Connected apps), or null (CSV, here) */
const appOf = (source: WatchSource): ConnectionService | 'plex' | null =>
  source === 'plex' ? 'plex' : serviceOfSource(source);

/** "Netflix sync", "Plex", "Imported CSV", "Marked here" */
export function sourceLabel(source: WatchSource): string {
  if (source === 'csv') {
    return 'Imported CSV';
  }
  if (source === 'here') {
    return 'Marked here';
  }
  const app = appOf(source);
  const name = app ? APP_NAMES[app] : source;
  return source === 'plex' ? name : `${name} sync`;
}

/** The service in a sentence: "Netflix" for its sync, else the label */
export function sourceName(source: WatchSource): string {
  const app = appOf(source);
  return app ? APP_NAMES[app] : sourceLabel(source);
}

/** The source's logo at the tag's size; null draws a glyph (CSV, here) */
export function sourceLogo(source: WatchSource): string | null {
  const app = appOf(source);
  return app ? generateTmdbImageUrl(LOGO_PATHS[app], 'w92') : null;
}

/**
 * Only a watch that came from elsewhere is tagged: a mark made here is the
 * default, and an older mark nothing names shows nothing
 */
export const isElsewhere = (
  source: WatchSource | null | undefined,
): source is Exclude<WatchSource, 'here'> => !!source && source !== 'here';

/** Connected apps with one card open (`?app=`, HS Final decision 9) */
const connectedAppHref = (app: ConnectionService | 'plex'): string =>
  `/settings/connected-apps?app=${app}`;

/** Settings › Import, at "Your last import" with its Undo */
const LAST_IMPORT_HREF = '/settings/import#last-import';

/**
 * Where the owner's tag goes: a sync or Plex to its card in Connected apps,
 * an import to the last import while it can be undone (`lastImport`); an
 * earlier import and a mark made here are no link
 */
export function sourceHref(
  source: WatchSource,
  lastImport: boolean,
): string | null {
  if (source === 'csv') {
    return lastImport ? LAST_IMPORT_HREF : null;
  }
  const app = appOf(source);
  return app ? connectedAppHref(app) : null;
}
