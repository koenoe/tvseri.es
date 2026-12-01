import { APP_TILES } from '@/components/brand/appTiles';
import { PALE_TINT } from '../brand';
import { profileChanged, standardCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.hbomax;
const SITE = 'hbomax.com';
const COPY = standardCopy(TILE.name);

export const HBO_MAX: ConnectedService = {
  ...TILE,
  copy: {
    ...COPY,
    profileTitle: 'HBO Max profile',
    reconnect:
      'HBO Max signed this browser out, so your history has stopped syncing. On hbomax.com, sign in and switch to your profile, then connect again.',
    // The profile comes first: the sync reads the profile that was open
    // when you connected
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to HBO Max.',
      'On hbomax.com, switch to the profile whose history you want here.',
      'Press Connect and confirm in the extension.',
      'The first sync takes a few minutes longer while it looks through HBO Max. After that, new episodes sync each night and show up here. A show you start and finish in one go can take up to a week to appear.',
    ],
    syncFailed: {
      ...COPY.syncFailed,
      'profile-changed': profileChanged(TILE.name, SITE),
    },
    syncRunning: 'Syncing your HBO Max history now…',
  },
  dot: 'rounded-full bg-hbomax',
  facts: ['Chrome extension'],
  hairline: 'border-hbomax/18',
  id: 'hbomax',
  pill: 'bg-hbomax text-black',
  site: SITE,
  // White, near Apple TV+'s silver: its lighter tint, not the coloured brands'
  surface: `[--card-brand:var(--color-hbomax)] [--card-ground:#18181a] ${PALE_TINT}`,
};
