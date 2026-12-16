import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { appCopy, profileChanged, standardCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.netflix;
const SITE = 'netflix.com';
const COPY = standardCopy(TILE.name);

export const NETFLIX: ConnectedService = {
  ...TILE,
  app: appCopy(TILE.name, {
    last: 'Your watched episodes sync from Netflix and show up here.',
    profiles: true,
  }),
  colours: {
    brand: '#e50914',
    ground: '#241618',
    pill: { fill: '#e50914', ink: '#ffffff' },
  },
  copy: {
    ...COPY,
    profileTitle: 'Netflix profile',
    reconnect:
      'Netflix signed this browser out, so your history has stopped syncing. On netflix.com, sign in and switch to your profile, then connect again.',
    // The profile comes first, as the link takes whichever is active
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to Netflix.',
      'On netflix.com, switch to the profile whose history you want here.',
      'Press Connect and confirm in the extension.',
      'Your watched episodes sync from Netflix and show up here.',
    ],
    syncFailed: {
      ...COPY.syncFailed,
      changed:
        'Netflix changed its history page, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
      'profile-changed': profileChanged(TILE.name, SITE),
    },
    syncRunning: 'Syncing your Netflix history now…',
  },
  dot: 'rounded-full bg-netflix',
  hairline: 'border-netflix/18',
  id: 'netflix',
  pill: 'bg-netflix text-white',
  site: SITE,
  surface: `[--card-brand:var(--color-netflix)] [--card-ground:#241618] ${BRAND_TINT}`,
};
