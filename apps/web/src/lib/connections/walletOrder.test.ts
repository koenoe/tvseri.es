import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { walletOrder } from './walletOrder';

const linked = (
  lastSyncedAt: number | null,
  linkedAt: number | null = 1,
): Pick<
  ConnectionStatus,
  'connected' | 'lastSyncedAt' | 'linkedAt' | 'sync'
> => ({
  connected: true,
  lastSyncedAt,
  linkedAt,
  sync: null,
});

const PLEX = { createdAt: new Date(0).toISOString(), lastReceivedAt: null };

// The stack's own rule is walletOf's (wallet.test.ts): here, the rows beside it
describe('walletOrder', () => {
  it('stacks the linked services in the page order; the rest, in it too, are rows', () => {
    expect(
      walletOrder(['netflix', 'disney', 'prime'], {
        netflix: linked(5, 2),
        prime: linked(9, 1),
      }),
    ).toEqual({ ids: ['netflix', 'prime'], rows: ['disney'] });
  });

  it('stacks nothing with nothing linked', () => {
    expect(walletOrder(['netflix'], { netflix: null })).toEqual({
      ids: [],
      rows: ['netflix'],
    });
  });

  it('stacks a linked Plex; the rows stay the services’', () => {
    expect(walletOrder(['netflix'], { netflix: linked(5) }, PLEX)).toEqual({
      ids: ['netflix', 'plex'],
      rows: [],
    });
  });

  it('leaves Plex out unlinked (or unread)', () => {
    expect(walletOrder(['netflix'], { netflix: linked(5) }, null).ids).toEqual([
      'netflix',
    ]);
  });
});
