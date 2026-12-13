import { APP_TILES } from '@/components/brand/appTiles';
import { SERVICE_COPY } from '@/lib/connections/serviceCopy';
import { BRAND_TINT } from '../brand';
import type { ConnectedService } from './types';

const TILE = APP_TILES.netflix;
export const NETFLIX: ConnectedService = {
  ...TILE,
  ...SERVICE_COPY.netflix,
  dot: 'rounded-full bg-netflix',
  hairline: 'border-netflix/18',
  pill: 'bg-netflix text-white',
  surface: `[--card-brand:var(--color-netflix)] [--card-ground:#241618] ${BRAND_TINT}`,
};
