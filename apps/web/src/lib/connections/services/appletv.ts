import { APP_TILES } from '@/components/brand/appTiles';
import { PALE_TINT } from '@/lib/connections/brand';
import { appCopy, standardCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.appletv;

export const APPLE_TV: ConnectedService = {
  ...TILE,
  app: appCopy(TILE.name, {
    last: 'The first sync brings in your Apple TV+ viewing with the dates you watched. After that it syncs each night, and the episodes you finish show up here.',
    profiles: false,
  }),
  colours: {
    brand: '#b0b0b8',
    ground: '#18181a',
    pill: { fill: '#b0b0b8', ink: '#000000' },
  },
  copy: {
    ...standardCopy(TILE.name),
    // Apple keeps a short recent list; older plays come from each show's
    // own page, so no window is promised
    everything:
      'Apple keeps only your recent plays in one list, so older ones are read series by series.',
    profileTitle: null,
    reconnect:
      'Apple TV+ signed this browser out, so your viewing has stopped syncing. Sign in on tv.apple.com, then connect again.',
    // The sync reads the Apple ID that's signed in: family members each
    // have their own and connect it themselves
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to tv.apple.com with your own Apple ID.',
      'Press Connect and confirm in the extension.',
      'The first sync brings in your Apple TV+ viewing with the dates you watched. After that it syncs each night, and the episodes you finish show up here.',
    ],
    syncRunning: 'Syncing your Apple TV+ viewing now…',
  },
  dot: 'rounded-full bg-appletv',
  hairline: 'border-appletv/18',
  id: 'appletv',
  pill: 'bg-appletv text-black',
  site: 'tv.apple.com',
  // Apple's silver is near white: a lighter tint than the coloured brands'
  surface: `[--card-brand:var(--color-appletv)] [--card-ground:#18181a] ${PALE_TINT}`,
};
