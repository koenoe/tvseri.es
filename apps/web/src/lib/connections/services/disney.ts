import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { appCopy, profileChanged, standardCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.disney;
const SITE = 'disneyplus.com';
const COPY = standardCopy(TILE.name);

export const DISNEY_PLUS: ConnectedService = {
  ...TILE,
  app: appCopy(TILE.name, {
    last: 'Disney+ syncs when you press Sync now here, and the sync starts straight away. The first one takes a few minutes longer while it looks through Disney+.',
    profiles: true,
  }),
  colours: {
    brand: '#0ca7b7',
    ground: '#131722',
    pill: { fill: '#088092', ink: '#ffffff' },
  },
  copy: {
    ...COPY,
    profileTitle: 'Disney+ profile',
    reconnect:
      'Disney+ signed this browser out, so your history has stopped syncing. On disneyplus.com, sign in and switch to your profile, then connect again.',
    // The profile comes first: the sync reads the profile that was open on
    // disneyplus.com when you connected. A manual-sync service: no nightly
    // sync to promise
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to Disney+.',
      'On disneyplus.com, switch to the profile whose history you want here.',
      'Press Connect and confirm in the extension.',
      'Disney+ syncs when you press Sync now here: the extension renews your Disney+ sign-in and the sync starts straight away. The first one takes a few minutes longer while it looks through Disney+.',
    ],
    syncFailed: {
      ...COPY.syncFailed,
      expired:
        'Disney+’s sign-in ran out before this sync finished. Press Sync now to sync again: it picks up where it stopped.',
      'profile-changed': profileChanged(TILE.name, SITE),
    },
    syncRunning: 'Syncing your Disney+ history now…',
  },
  dot: 'rounded-full bg-disney',
  hairline: 'border-disney/18',
  id: 'disney',
  // White on the lifted blue is under 4.5:1: Disney+'s own darker blue
  pill: 'bg-disney-deep text-white',
  site: SITE,
  surface: `[--card-brand:var(--color-disney)] [--card-ground:#131722] ${BRAND_TINT}`,
};
