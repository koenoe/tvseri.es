import { APP_TILES } from '@/components/brand/appTiles';
import type { ConnectedService } from './types';

export const DISNEY_PLUS: ConnectedService = {
  ...APP_TILES.disney,
  available:
    'shadow-[inset_0_2px_0_var(--color-disney),inset_0_0_0_1px_rgb(255_255_255/0.07)]',
  connected:
    'bg-[#131722] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--color-disney)_20%,transparent)_0%,color-mix(in_srgb,var(--color-disney)_12%,transparent)_28%,color-mix(in_srgb,var(--color-disney)_10%,transparent)_100%)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-disney)_30%,transparent)]',
  copy: {
    activityHeading: 'Last watched',
    profileTitle: 'Disney+ profile',
    reconnect:
      'Disney+ signed this browser out, so your history has stopped syncing. On disneyplus.com, sign in and switch to your profile, then connect again.',
    signedOutStatus: 'Disney+ signed you out · reconnect',
    // The profile comes first: the sync reads the profile that was open on
    // disneyplus.com when you connected
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to Disney+.',
      'On disneyplus.com, switch to the profile whose history you want here.',
      'Press Connect and confirm in the extension.',
      'The first sync takes a few minutes longer while it looks through Disney+. After that, your watched episodes sync each night and show up here.',
    ],
    syncFailed: {
      changed:
        'Disney+ changed how it lists your viewing, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
      'profile-changed':
        'Disney+ is on a different profile than the one you connected, so the sync stopped rather than mix in someone else’s viewing. Switch back to it on disneyplus.com, or connect again from the profile you want.',
      'rate-limited':
        'Disney+ is busy or limiting reads for now, so the sync paused. The next one picks up where it stopped.',
      'signed-out':
        'Disney+ signed this connection out. Connect again through the extension.',
    },
    syncRunning: 'Syncing your Disney+ history now…',
    unavailable:
      'Disney+ connects through the tvseri.es extension for Chrome on a computer.',
  },
  dot: 'rounded-full bg-disney',
  facts: ['Chrome extension'],
  hairline: 'border-disney/18',
  id: 'disney',
  // White on the lifted blue is under 4.5:1: Disney+'s own darker blue
  pill: 'bg-[#0e47ba] text-white',
  site: 'disneyplus.com',
};
