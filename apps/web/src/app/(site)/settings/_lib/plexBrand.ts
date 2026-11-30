import { APP_TILES } from '@/components/brand/appTiles';
import type { AppBrandLook } from './brand';

export const PLEX_BRAND: AppBrandLook = {
  ...APP_TILES.plex,
  dot: 'rounded-full bg-plex',
  facts: ['Built in', 'Needs Plex Pass'],
  hairline: 'border-plex/18',
  pill: 'bg-plex text-[#1d1400]',
  // Gold needs a stronger tint than the other brands to read as its colour
  surface:
    '[--card-brand:var(--color-plex)] [--card-ground:#1f2425] [--card-tint-top:24%] [--card-tint-mid:14%] [--card-tint-end:12%] [--card-tint-edge:35%]',
};
