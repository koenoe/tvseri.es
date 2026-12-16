import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { appCopy, profileCopy } from './copy';
import type { ConnectedService } from './types';

/** The steps' last line, on the web and in the app */
const LAST_STEP =
  'The first sync takes a few minutes longer while it looks through Paramount+. After that, your watched episodes sync each night and show up here.';
const TILE = APP_TILES.paramount;
const SITE = 'paramountplus.com';
const COPY = profileCopy(TILE.name, SITE, LAST_STEP);

export const PARAMOUNT_PLUS: ConnectedService = {
  ...TILE,
  app: appCopy(TILE.name, {
    last: LAST_STEP,
    profiles: true,
  }),
  colours: {
    brand: '#2a76ff',
    ground: '#131a26',
    pill: { fill: '#0064ff', ink: '#ffffff' },
  },
  copy: COPY,
  dot: 'rounded-full bg-paramount',
  hairline: 'border-paramount/18',
  id: 'paramount',
  // White on the lifted blue is under 4.5:1: Paramount+'s own blue
  pill: 'bg-paramount-deep text-white',
  site: SITE,
  surface: `[--card-brand:var(--color-paramount)] [--card-ground:#131a26] ${BRAND_TINT}`,
};
