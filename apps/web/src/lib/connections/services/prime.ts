import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { appCopy, profileCopy } from './copy';
import type { ConnectedService } from './types';

/** The steps' last line, on the web and in the app */
const LAST_STEP =
  'Your watched episodes sync from Prime Video and show up here.';
const TILE = APP_TILES.prime;
const SITE = 'primevideo.com';
const COPY = profileCopy(TILE.name, SITE, LAST_STEP);

export const PRIME_VIDEO: ConnectedService = {
  ...TILE,
  app: appCopy(TILE.name, {
    last: LAST_STEP,
    profiles: true,
  }),
  colours: {
    brand: '#00a8e1',
    ground: '#141d22',
    pill: { fill: '#00a8e1', ink: '#00141c' },
  },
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
