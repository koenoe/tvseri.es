import type { ConnectionService } from '@tvseri.es/schemas';

import type { AppBrand } from '@/components/brand/appNames';

import type { AppBrandLook } from '@/lib/connections/brand';
import { PLEX_BRAND } from '@/lib/connections/plexBrand';
import { APPLE_TV } from './appletv';
import { BBC_IPLAYER } from './bbc';
import { DISNEY_PLUS } from './disney';
import { HBO_MAX } from './hbomax';
import { NETFLIX } from './netflix';
import { PARAMOUNT_PLUS } from './paramount';
import { PRIME_VIDEO } from './prime';
import type { ConnectedService } from './types';

/** Every connectable service's card (the page's order is `CONNECTION_SERVICES`) */
const CONNECTED_SERVICES: Readonly<
  Record<ConnectionService, ConnectedService>
> = {
  appletv: APPLE_TV,
  bbc: BBC_IPLAYER,
  disney: DISNEY_PLUS,
  hbomax: HBO_MAX,
  netflix: NETFLIX,
  paramount: PARAMOUNT_PLUS,
  prime: PRIME_VIDEO,
};

export const connectedService = (id: ConnectionService): ConnectedService =>
  CONNECTED_SERVICES[id];

export type { AppBrand };

export const brandOf = (brand: AppBrand): AppBrandLook =>
  brand === 'plex' ? PLEX_BRAND : CONNECTED_SERVICES[brand];
