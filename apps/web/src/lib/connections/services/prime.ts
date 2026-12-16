import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { appCopy, profileChanged, standardCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.prime;
const SITE = 'primevideo.com';
const COPY = standardCopy(TILE.name);

export const PRIME_VIDEO: ConnectedService = {
  ...TILE,
  app: appCopy(TILE.name, {
    last: 'Your watched episodes sync from Prime Video and show up here.',
    profiles: true,
  }),
  colours: {
    brand: '#00a8e1',
    ground: '#141d22',
    pill: { fill: '#00a8e1', ink: '#00141c' },
  },
  copy: {
    ...COPY,
    profileTitle: 'Prime Video profile',
    reconnect:
      'Prime Video signed this browser out, so your history has stopped syncing. On primevideo.com, sign in and switch to your profile, then connect again.',
    // The profile comes first, as the link takes whichever is active
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to Prime Video.',
      'On primevideo.com, switch to the profile whose history you want here.',
      'Press Connect and confirm in the extension.',
      'Your watched episodes sync from Prime Video and show up here.',
    ],
    syncFailed: {
      ...COPY.syncFailed,
      changed:
        'Prime Video changed its history page, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
      'profile-changed': profileChanged(TILE.name, SITE),
    },
    syncRunning: 'Syncing your Prime Video history now…',
  },
  dot: 'rounded-full bg-prime',
  hairline: 'border-prime/18',
  id: 'prime',
  // White on Prime blue is under 4.5:1: dark text, as Plex's gold pill
  pill: 'bg-prime text-[#00141c]',
  site: SITE,
  surface: `[--card-brand:var(--color-prime)] [--card-ground:#141d22] ${BRAND_TINT}`,
};
