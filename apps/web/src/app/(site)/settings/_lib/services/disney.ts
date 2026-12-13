import { APP_TILES } from '@/components/brand/appTiles';
import { SERVICE_COPY } from '@/lib/connections/serviceCopy';
import { BRAND_TINT } from '../brand';
import type { ConnectedService } from './types';

const TILE = APP_TILES.disney;
export const DISNEY_PLUS: ConnectedService = {
  ...TILE,
  ...SERVICE_COPY.disney,
  dot: 'rounded-full bg-disney',
  hairline: 'border-disney/18',
  // White on the lifted blue is under 4.5:1: Disney+'s own darker blue
  pill: 'bg-disney-deep text-white',
  surface: `[--card-brand:var(--color-disney)] [--card-ground:#131722] ${BRAND_TINT}`,
};
