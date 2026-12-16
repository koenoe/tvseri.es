import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { appCopy, profileChanged, standardCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.paramount;
const SITE = 'paramountplus.com';
const COPY = standardCopy(TILE.name);

export const PARAMOUNT_PLUS: ConnectedService = {
  ...TILE,
  app: appCopy(TILE.name, {
    last: 'The first sync takes a few minutes longer while it looks through Paramount+. After that, your watched episodes sync each night and show up here.',
    profiles: true,
  }),
  colours: {
    brand: '#2a76ff',
    ground: '#131a26',
    pill: { fill: '#0064ff', ink: '#ffffff' },
  },
  copy: {
    ...COPY,
    profileTitle: 'Paramount+ profile',
    reconnect:
      'Paramount+ signed this browser out, so your history has stopped syncing. On paramountplus.com, sign in and switch to your profile, then connect again.',
    // The profile comes first, as the link takes whichever is active
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to Paramount+.',
      'On paramountplus.com, switch to the profile whose history you want here.',
      'Press Connect and confirm in the extension.',
      'The first sync takes a few minutes longer while it looks through Paramount+. After that, your watched episodes sync each night and show up here.',
    ],
    syncFailed: {
      ...COPY.syncFailed,
      'profile-changed': profileChanged(TILE.name, SITE),
    },
    syncRunning: 'Syncing your Paramount+ history now…',
  },
  dot: 'rounded-full bg-paramount',
  hairline: 'border-paramount/18',
  id: 'paramount',
  // White on the lifted blue is under 4.5:1: Paramount+'s own blue
  pill: 'bg-paramount-deep text-white',
  site: SITE,
  surface: `[--card-brand:var(--color-paramount)] [--card-ground:#131a26] ${BRAND_TINT}`,
};
