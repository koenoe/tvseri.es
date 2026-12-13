import { APP_TILES } from '@/components/brand/appTiles';
import { SERVICE_COPY } from '@/lib/connections/serviceCopy';
import { BRAND_TINT } from '../brand';
import type { ConnectedService } from './types';

const TILE = APP_TILES.bbc;

export const BBC_IPLAYER: ConnectedService = {
  ...TILE,
  ...SERVICE_COPY.bbc,
  dot: 'rounded-full bg-iplayer',
  hairline: 'border-iplayer/18',
  // White on iPlayer pink is under 4.5:1: dark text, as Plex's gold pill
  pill: 'bg-iplayer text-[#1f0612]',
  surface: `[--card-brand:var(--color-iplayer)] [--card-ground:#24161d] ${BRAND_TINT}`,
};
