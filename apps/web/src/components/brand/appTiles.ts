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
  tile: Readonly<{ glyph: string; ground: string }>;
}>;

export const APP_TILES: Readonly<Record<AppBrand, AppTileLook>> = {
  appletv: {
    Logo: AppleTvLogo,
    name: APP_NAMES.appletv,
    tile: { glyph: 'size-7 text-appletv md:size-9', ground: 'bg-black' },
  },
  bbc: {
    Logo: BbcIplayerLogo,
    name: APP_NAMES.bbc,
    tile: { glyph: 'size-7 text-iplayer md:size-9', ground: 'bg-[#141414]' },
  },
  // White on Disney+'s own blue (7.9:1)
  disney: {
    Logo: DisneyPlusLogo,
    name: APP_NAMES.disney,
    tile: { glyph: 'size-7 text-white md:size-9', ground: 'bg-[#0e47ba]' },
  },
  // Wordmarks are wide, so they're sized by width; white on HBO Max's own blue
  hbomax: {
    Logo: HboMaxLogo,
    name: APP_NAMES.hbomax,
    tile: { glyph: 'h-auto w-9 text-white md:w-11', ground: 'bg-[#002be7]' },
  },
  netflix: {
    Logo: NetflixLogo,
    name: APP_NAMES.netflix,
    tile: { glyph: 'size-7 text-netflix md:size-9', ground: 'bg-[#141414]' },
  },
  // Wordmarks are wide, so they're sized by width
  plex: {
    Logo: PlexLogo,
    name: APP_NAMES.plex,
    tile: { glyph: 'h-auto w-9 md:w-11', ground: 'bg-[#282a2d]' },
  },
  prime: {
    Logo: PrimeVideoLogo,
    name: APP_NAMES.prime,
    tile: { glyph: 'h-auto w-9 text-prime md:w-11', ground: 'bg-[#0f171e]' },
  },
};
