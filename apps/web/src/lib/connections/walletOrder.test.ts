import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { walletFront, walletOrder } from './walletOrder';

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
  it('stacks the linked services as linked; the rest, in the page order, are rows', () => {
    expect(
      walletOrder(['netflix', 'disney', 'prime'], {
        netflix: linked(5, 2),
        prime: linked(9, 1),
      }),
    ).toEqual({ front: 'prime', ids: ['prime', 'netflix'], rows: ['disney'] });
  });

  it('has no front with nothing linked', () => {
    expect(walletOrder(['netflix'], { netflix: null })).toEqual({
      front: null,
      ids: [],
      rows: ['netflix'],
    });
  });

  it('stacks a linked Plex; the rows stay the services’', () => {
    expect(walletOrder(['netflix'], { netflix: linked(5) }, PLEX)).toEqual({
      front: 'netflix',
      ids: ['plex', 'netflix'],
      rows: [],
    });
  });

  it('leaves Plex out unlinked (or unread)', () => {
    expect(walletOrder(['netflix'], { netflix: linked(5) }, null).ids).toEqual([
      'netflix',
    ]);
  });
});

describe('walletFront', () => {
  const ids = ['netflix', 'prime'] as const;
  const live = { ...linked(9), status: 'ok' as const };
  const waiting = { ...linked(null), status: 'ok' as const };

  it('puts the pass a link asked for in front', () => {
    expect(
      walletFront({
        ids,
        needing: '',
        newest: 'netflix',
        opened: 'prime',
        statuses: {},
      }),
    ).toBe('prime');
  });

  it('puts a fault in front of the newest activity', () => {
    expect(
      walletFront({
        ids,
        needing: 'prime',
        newest: 'netflix',
        opened: null,
        statuses: { netflix: live, prime: { ...live, status: 'signed-out' } },
      }),
    ).toBe('prime');
  });

  it('leaves a first sync still to start behind the newest activity', () => {
    expect(
      walletFront({
        ids,
        needing: 'prime',
        newest: 'netflix',
        opened: null,
        statuses: { netflix: live, prime: waiting },
      }),
    ).toBe('netflix');
  });
});
