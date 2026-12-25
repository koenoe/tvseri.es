import type { ConnectionService } from '@tvseri.es/schemas';

export type AppBrand = 'plex' | ConnectionService;

/** What a connected app is called, on every page and in every message */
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
