import { APP_TILES } from '@/components/brand/appTiles';
import { SERVICE_COPY } from '@/lib/connections/serviceCopy';
import { PALE_TINT } from '../brand';
import type { ConnectedService } from './types';

const TILE = APP_TILES.appletv;

export const APPLE_TV: ConnectedService = {
  ...TILE,
  ...SERVICE_COPY.appletv,
  dot: 'rounded-full bg-appletv',
  hairline: 'border-appletv/18',
  pill: 'bg-appletv text-black',
  // Apple's silver is near white: a lighter tint than the coloured brands'
  surface: `[--card-brand:var(--color-appletv)] [--card-ground:#18181a] ${PALE_TINT}`,
};
