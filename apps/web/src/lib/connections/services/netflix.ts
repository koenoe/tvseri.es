import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { appCopy, profileCopy } from './copy';
import type { ConnectedService } from './types';

/** The steps' last line, on the web and in the app */
const LAST_STEP = 'Your watched episodes sync from Netflix and show up here.';
const TILE = APP_TILES.netflix;
const SITE = 'netflix.com';
const COPY = profileCopy(TILE.name, SITE, LAST_STEP);

export const NETFLIX: ConnectedService = {
  ...TILE,
  app: appCopy(TILE.name, {
    last: LAST_STEP,
    profiles: true,
  }),
  colours: {
    brand: '#e50914',
    ground: '#241618',
    pill: { fill: '#e50914', ink: '#ffffff' },
  },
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
