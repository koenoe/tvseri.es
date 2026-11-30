import type { ComponentType } from 'react';

import { APP_NAMES, type AppBrand } from './appNames';
import AppleTvLogo from './logos/AppleTvLogo';
import BbcIplayerLogo from './logos/BbcIplayerLogo';
import DisneyPlusLogo from './logos/DisneyPlusLogo';
import HboMaxLogo from './logos/HboMaxLogo';
import NetflixLogo from './logos/NetflixLogo';
import PlexLogo from './logos/PlexLogo';
import PrimeVideoLogo from './logos/PrimeVideoLogo';

/** Full class strings, so Tailwind sees each one */
export type AppTileLook = Readonly<{
  Logo: ComponentType<Readonly<{ className: string }>>;
  /** The app's name, as every card, tag and list says it */
  name: string;
  tile: Readonly<{
    ground: string;
    /** The logo's colour; none for a logo drawn in its own */
    ink?: string;
    /** A wordmark is wide, so it's sized by width (`AppTile` sizes both) */
    shape: 'mark' | 'wordmark';
  }>;
}>;

export const APP_TILES: Readonly<Record<AppBrand, AppTileLook>> = {
  appletv: {
    Logo: AppleTvLogo,
    name: APP_NAMES.appletv,
    tile: { ground: 'bg-black', ink: 'text-appletv', shape: 'mark' },
  },
  bbc: {
    Logo: BbcIplayerLogo,
    name: APP_NAMES.bbc,
    tile: { ground: 'bg-[#141414]', ink: 'text-iplayer', shape: 'mark' },
  },
  // White on Disney+'s own blue (7.9:1)
  disney: {
    Logo: DisneyPlusLogo,
    name: APP_NAMES.disney,
    tile: { ground: 'bg-[#0e47ba]', ink: 'text-white', shape: 'mark' },
  },
  // White on HBO Max's own blue
  hbomax: {
    Logo: HboMaxLogo,
    name: APP_NAMES.hbomax,
    tile: { ground: 'bg-[#002be7]', ink: 'text-white', shape: 'wordmark' },
  },
  netflix: {
    Logo: NetflixLogo,
    name: APP_NAMES.netflix,
    tile: { ground: 'bg-[#141414]', ink: 'text-netflix', shape: 'mark' },
  },
  plex: {
    Logo: PlexLogo,
    name: APP_NAMES.plex,
    tile: { ground: 'bg-[#282a2d]', shape: 'wordmark' },
  },
  prime: {
    Logo: PrimeVideoLogo,
    name: APP_NAMES.prime,
    tile: { ground: 'bg-[#0f171e]', ink: 'text-prime', shape: 'wordmark' },
  },
};
