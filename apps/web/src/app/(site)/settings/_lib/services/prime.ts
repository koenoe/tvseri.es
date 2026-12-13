import { APP_TILES } from '@/components/brand/appTiles';
import { SERVICE_COPY } from '@/lib/connections/serviceCopy';
import { BRAND_TINT } from '../brand';
import type { ConnectedService } from './types';

const TILE = APP_TILES.prime;
export const PRIME_VIDEO: ConnectedService = {
  ...TILE,
  ...SERVICE_COPY.prime,
  dot: 'rounded-full bg-prime',
  hairline: 'border-prime/18',
  // White on Prime blue is under 4.5:1: dark text, as Plex's gold pill
  pill: 'bg-prime text-[#00141c]',
  surface: `[--card-brand:var(--color-prime)] [--card-ground:#141d22] ${BRAND_TINT}`,
};
