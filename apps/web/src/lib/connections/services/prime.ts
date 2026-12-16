import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { profileCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.prime;
const SITE = 'primevideo.com';
const COPY = profileCopy(
  TILE.name,
  SITE,
  'Your watched episodes sync from Prime Video and show up here.',
);

export const PRIME_VIDEO: ConnectedService = {
  ...TILE,
  copy: {
    ...COPY,
    syncFailed: {
      ...COPY.syncFailed,
      changed:
        'Prime Video changed its history page, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
    },
  },
  dot: 'rounded-full bg-prime',
  hairline: 'border-prime/18',
  id: 'prime',
  // White on Prime blue is under 4.5:1: dark text, as Plex's gold pill
  pill: 'bg-prime text-[#00141c]',
  site: SITE,
  surface: `[--card-brand:var(--color-prime)] [--card-ground:#141d22] ${BRAND_TINT}`,
};
