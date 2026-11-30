import { APP_TILES } from '@/components/brand/appTiles';
import type { ConnectedService } from './types';

export const APPLE_TV: ConnectedService = {
  ...APP_TILES.appletv,
  available:
    'shadow-[inset_0_2px_0_var(--color-appletv),inset_0_0_0_1px_rgb(255_255_255/0.07)]',
  // Apple's silver is near white: a lighter tint than the coloured brands'
  connected:
    'bg-[#18181a] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--color-appletv)_10%,transparent)_0%,color-mix(in_srgb,var(--color-appletv)_6%,transparent)_28%,color-mix(in_srgb,var(--color-appletv)_5%,transparent)_100%)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-appletv)_20%,transparent)]',
  copy: {
    activityHeading: 'Last watched',
    // Apple keeps a short recent list; older plays come from each show's
    // own page, so no window is promised
    everything:
      'Apple keeps only your recent plays in one list, so older ones are read show by show.',
    profileTitle: null,
    reconnect:
      'Apple TV+ signed this browser out, so your viewing has stopped syncing. Sign in on tv.apple.com, then connect again.',
    signedOutStatus: 'Apple TV+ signed you out · reconnect',
    // The sync reads the Apple ID that's signed in: family members each
    // have their own and connect it themselves
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to tv.apple.com with your own Apple ID.',
      'Press Connect and confirm in the extension.',
      'The first sync brings in your Apple TV+ viewing with the dates you watched. After that it syncs each night, and the episodes you finish show up here.',
    ],
    syncFailed: {
      changed:
        'Apple TV+ changed how it lists your viewing, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
      'rate-limited':
        'Apple TV+ is busy or limiting reads for now, so the sync paused. The next one picks up where it stopped.',
      'signed-out':
        'Apple TV+ signed this connection out. Connect again through the extension.',
    },
    syncRunning: 'Syncing your Apple TV+ viewing now…',
    unavailable:
      'Apple TV+ connects through the tvseri.es extension for Chrome on a computer.',
  },
  dot: 'rounded-full bg-appletv',
  facts: ['Chrome extension'],
  hairline: 'border-appletv/18',
  id: 'appletv',
  pill: 'bg-appletv text-black',
  site: 'tv.apple.com',
};
