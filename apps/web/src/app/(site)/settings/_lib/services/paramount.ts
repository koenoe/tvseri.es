import { APP_TILES } from '@/components/brand/appTiles';
import { SERVICE_COPY } from '@/lib/connections/serviceCopy';
import { BRAND_TINT } from '../brand';
import type { ConnectedService } from './types';

const TILE = APP_TILES.paramount;
export const PARAMOUNT_PLUS: ConnectedService = {
  ...TILE,
  ...SERVICE_COPY.paramount,
  dot: 'rounded-full bg-paramount',
  hairline: 'border-paramount/18',
  // White on the lifted blue is under 4.5:1: Paramount+'s own blue
  pill: 'bg-paramount-deep text-white',
  surface: `[--card-brand:var(--color-paramount)] [--card-ground:#131a26] ${BRAND_TINT}`,
};
