import { APP_TILES } from '@/components/brand/appTiles';
import { SERVICE_COPY } from '@/lib/connections/serviceCopy';
import { PALE_TINT } from '../brand';
import type { ConnectedService } from './types';

const TILE = APP_TILES.hbomax;
export const HBO_MAX: ConnectedService = {
  ...TILE,
  ...SERVICE_COPY.hbomax,
  dot: 'rounded-full bg-hbomax',
  hairline: 'border-hbomax/18',
  pill: 'bg-hbomax text-black',
  // White, near Apple TV+'s silver: its lighter tint, not the coloured brands
  surface: `[--card-brand:var(--color-hbomax)] [--card-ground:#18181a] ${PALE_TINT}`,
};
