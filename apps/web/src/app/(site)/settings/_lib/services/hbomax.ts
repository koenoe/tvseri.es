import { APP_TILES } from '@/components/brand/appTiles';
import type { ConnectedService } from './types';

export const HBO_MAX: ConnectedService = {
  ...APP_TILES.hbomax,
  available:
    'shadow-[inset_0_2px_0_var(--color-hbomax),inset_0_0_0_1px_rgb(255_255_255/0.07)]',
  // White, near Apple TV+'s silver: its lighter tint, not the coloured brands'
  connected:
    'bg-[#18181a] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--color-hbomax)_10%,transparent)_0%,color-mix(in_srgb,var(--color-hbomax)_6%,transparent)_28%,color-mix(in_srgb,var(--color-hbomax)_5%,transparent)_100%)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-hbomax)_20%,transparent)]',
  copy: {
    activityHeading: 'Last watched',
    profileTitle: 'HBO Max profile',
    reconnect:
      'HBO Max signed this browser out, so your history has stopped syncing. On hbomax.com, sign in and switch to your profile, then connect again.',
    signedOutStatus: 'HBO Max signed you out · reconnect',
    // The profile comes first: the sync reads the profile that was open
    // when you connected
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to HBO Max.',
      'On hbomax.com, switch to the profile whose history you want here.',
      'Press Connect and confirm in the extension.',
      'The first sync takes a few minutes longer while it looks through HBO Max. After that, new episodes sync each night and show up here. A show you start and finish in one go can take up to a week to appear.',
    ],
    syncFailed: {
      changed:
        'HBO Max changed how it lists your viewing, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
      'profile-changed':
        'HBO Max is on a different profile than the one you connected, so the sync stopped rather than mix in someone else’s viewing. Switch back to it on hbomax.com, or connect again from the profile you want.',
      'rate-limited':
        'HBO Max is busy or limiting reads for now, so the sync paused. The next one picks up where it stopped.',
      'signed-out':
        'HBO Max signed this connection out. Connect again through the extension.',
    },
    syncRunning: 'Syncing your HBO Max history now…',
    unavailable:
      'HBO Max connects through the tvseri.es extension for Chrome on a computer.',
  },
  dot: 'rounded-full bg-hbomax',
  facts: ['Chrome extension'],
  hairline: 'border-hbomax/18',
  id: 'hbomax',
  pill: 'bg-hbomax text-black',
  site: 'hbomax.com',
};
