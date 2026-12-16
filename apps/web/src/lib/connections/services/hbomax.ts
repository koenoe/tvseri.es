import { APP_TILES } from '@/components/brand/appTiles';
import { PALE_TINT } from '@/lib/connections/brand';
import { profileCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.hbomax;
const SITE = 'hbomax.com';
const COPY = profileCopy(
  TILE.name,
  SITE,
  'The first sync takes a few minutes longer while it looks through HBO Max. After that, new episodes sync each night and show up here. A series you start and finish in one go can take up to a week to appear.',
);

export const HBO_MAX: ConnectedService = {
  ...TILE,
  copy: COPY,
  dot: 'rounded-full bg-hbomax',
  hairline: 'border-hbomax/18',
  id: 'hbomax',
  pill: 'bg-hbomax text-black',
  site: SITE,
  // White, near Apple TV+'s silver: its lighter tint, not the coloured brands'
  surface: `[--card-brand:var(--color-hbomax)] [--card-ground:#18181a] ${PALE_TINT}`,
};
