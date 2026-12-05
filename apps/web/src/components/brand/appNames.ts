import type { ConnectionService } from '@tvseri.es/schemas';

export type AppBrand = 'plex' | ConnectionService;

/**
 * Apart from the logos (`appTiles.ts`): the marking commands' toasts name a
 * service on every page, and the logos' SVG paths would ride along into each
 * page's JS.
 */
export const APP_NAMES: Readonly<Record<AppBrand, string>> = {
  appletv: 'Apple TV+',
  bbc: 'BBC iPlayer',
  disney: 'Disney+',
  hbomax: 'HBO Max',
  netflix: 'Netflix',
  paramount: 'Paramount+',
  plex: 'Plex',
  prime: 'Prime Video',
};
