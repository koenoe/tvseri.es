import { APP_TILES } from '@/components/brand/appTiles';
import { BRAND_TINT } from '@/lib/connections/brand';
import { appCopy, standardCopy } from './copy';
import type { ConnectedService } from './types';

const TILE = APP_TILES.bbc;

export const BBC_IPLAYER: ConnectedService = {
  ...TILE,
  app: appCopy(TILE.name, {
    last: 'The first sync brings in your iPlayer history with the dates you watched. After that it syncs each night, and the episodes you finish show up here.',
    profiles: false,
  }),
  colours: {
    brand: '#ff4c98',
    ground: '#24161d',
    pill: { fill: '#ff4c98', ink: '#1f0612' },
  },
  copy: {
    ...standardCopy(TILE.name),
    profileTitle: null,
    reconnect:
      'BBC iPlayer signed this browser out, so your viewing has stopped syncing. Sign in on bbc.co.uk/iplayer, then connect again.',
    // The BBC's only profiles are children's (under 13), under the adult
    // account; the sync reads whichever is active. Deliberately not asked
    // for or checked (the owner's call, 30 Nov 2026)
    steps: [
      'Add the tvseri.es extension to Chrome on a computer where you’re signed in to BBC iPlayer.',
      'Press Connect and confirm in the extension.',
      'The first sync brings in your iPlayer history with the dates you watched. After that it syncs each night, and the episodes you finish show up here.',
    ],
    syncRunning: 'Syncing your BBC iPlayer viewing now…',
  },
  dot: 'rounded-full bg-iplayer',
  hairline: 'border-iplayer/18',
  id: 'bbc',
  // White on iPlayer pink is under 4.5:1: dark text, as Plex's gold pill
  pill: 'bg-iplayer text-[#1f0612]',
  site: 'bbc.co.uk/iplayer',
  surface: `[--card-brand:var(--color-iplayer)] [--card-ground:#24161d] ${BRAND_TINT}`,
};
