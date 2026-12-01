import type { ComponentType } from 'react';

import { APP_NAMES, type AppBrand } from './appNames';
import AppleTvLogo from './logos/AppleTvLogo';
import BbcIplayerLogo from './logos/BbcIplayerLogo';
import DisneyPlusLogo from './logos/DisneyPlusLogo';
import HboMaxLogo from './logos/HboMaxLogo';
import NetflixLogo from './logos/NetflixLogo';
import ParamountPlusLogo from './logos/ParamountPlusLogo';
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

/**
 * Each app's square app icon, redrawn as a tile: its mark on the icon's own
 * ground, both read from the icon the service serves (its apple-touch-icon
 * or web manifest icon, sampled), so the tile reads as the app on a phone.
 */
export const APP_TILES: Readonly<Record<AppBrand, AppTileLook>> = {
  // tv.apple.com's icon: the mark on a grey that darkens downwards
  appletv: {
    Logo: AppleTvLogo,
    name: APP_NAMES.appletv,
    tile: {
      ground: 'bg-[linear-gradient(180deg,#313131,#151515)]',
      ink: 'text-appletv-mark',
      shape: 'mark',
    },
  },
  // iPlayer's icon: the pink mark on black
  bbc: {
    Logo: BbcIplayerLogo,
    name: APP_NAMES.bbc,
    tile: { ground: 'bg-black', ink: 'text-iplayer', shape: 'mark' },
  },
  // disneyplus.com's icon: the white wordmark on a navy-to-teal sky
  disney: {
    Logo: DisneyPlusLogo,
    name: APP_NAMES.disney,
    tile: {
      ground:
        'bg-[linear-gradient(180deg,#042437,#08485a_50%,#0a8698_85%,#0ca7b7)]',
      ink: 'text-white',
      shape: 'wordmark',
    },
  },
  // White on black, as HBO Max draws itself since the 2025 rename
  hbomax: {
    Logo: HboMaxLogo,
    name: APP_NAMES.hbomax,
    tile: { ground: 'bg-black', ink: 'text-white', shape: 'mark' },
  },
  // The red N on the near-black netflix.com sits on
  netflix: {
    Logo: NetflixLogo,
    name: APP_NAMES.netflix,
    tile: { ground: 'bg-[#141414]', ink: 'text-netflix', shape: 'mark' },
  },
  // paramountplus.com's icon: the white mark on Paramount+ blue
  paramount: {
    Logo: ParamountPlusLogo,
    name: APP_NAMES.paramount,
    tile: { ground: 'bg-[#0064ff]', ink: 'text-white', shape: 'mark' },
  },
  // Plex's gold chevron on the near-black of its app icon
  plex: {
    Logo: PlexLogo,
    name: APP_NAMES.plex,
    tile: { ground: 'bg-[#141414]', shape: 'mark' },
  },
  // primevideo.com's icon: the white wordmark on Prime blue
  prime: {
    Logo: PrimeVideoLogo,
    name: APP_NAMES.prime,
    tile: { ground: 'bg-[#0578ff]', ink: 'text-white', shape: 'wordmark' },
  },
};
