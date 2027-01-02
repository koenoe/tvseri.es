import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { profileCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.paramount;
const SITE = 'paramountplus.com';
const COPY = profileCopy(
  TILE.name,
  SITE,
  'The first sync takes a few minutes longer while it looks through Paramount+. After that, your watched episodes sync each night and show up here.',
);

export const PARAMOUNT_PLUS: ConnectedService = {
  ...TILE,
  copy: {
    ...COPY,
    syncFailed: {
      ...COPY.syncFailed,
      'no-subscription':
        'Your Paramount+ subscription has ended. Renew it and syncing picks up again.',
    },
  },
  dot: 'rounded-full bg-paramount',
  hairline: 'border-paramount/18',
  id: 'paramount',
  // White on the lifted blue is under 4.5:1: Paramount+'s own blue
  pill: 'bg-paramount-deep text-white',
  site: SITE,
  surface: `[--card-brand:var(--color-paramount)] [--card-ground:#131a26] ${BRAND_TINT}`,
};
