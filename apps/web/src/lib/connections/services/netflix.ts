import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { profileCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.netflix;
const SITE = 'netflix.com';
const COPY = profileCopy(
  TILE.name,
  SITE,
  'Your watched episodes sync from Netflix and show up here.',
);

export const NETFLIX: ConnectedService = {
  ...TILE,
  copy: {
    ...COPY,
    syncFailed: {
      ...COPY.syncFailed,
      changed:
        'Netflix changed its history page, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
    },
  },
  dot: 'rounded-full bg-netflix',
  hairline: 'border-netflix/18',
  id: 'netflix',
  pill: 'bg-netflix text-white',
  site: SITE,
  surface: `[--card-brand:var(--color-netflix)] [--card-ground:#241618] ${BRAND_TINT}`,
};
