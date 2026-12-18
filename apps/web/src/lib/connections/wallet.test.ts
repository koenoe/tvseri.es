import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { type WalletFacts, walletOf } from './wallet';

const linked = (
  lastSyncedAt: number | null,
  linkedAt: number | null,
  running = false,
): WalletFacts => ({
  lastSyncedAt,
  linkedAt,
  sync: running
    ? ({ stalled: false, state: 'running' } as ConnectionStatus['sync'])
    : null,
});

const plexAt = (createdAt: number, lastReceivedAt: number | null) => ({
  createdAt: new Date(createdAt).toISOString(),
  lastReceivedAt,
});

describe('walletOf', () => {
  // Streaming services' own order, whenever each was connected (owner, 18 Dec)
  it('keeps the order given, whatever was connected first, Plex after them', () => {
    expect(
      walletOf(
        [
          ['netflix', linked(null, 30)],
          ['prime', linked(null, 10)],
        ],
        plexAt(20, null),
      ).order,
    ).toEqual(['netflix', 'prime', 'plex']);
  });

  it('puts the newest activity in front: last sync, last scrobble or link time', () => {
    const services = [
      ['netflix', linked(50, 10)],
      ['prime', linked(null, 60)],
    ] as const;
    expect(walletOf(services, null).front).toBe('prime');
    expect(walletOf(services, plexAt(5, 70)).front).toBe('plex');
    expect(walletOf([['netflix', linked(80, 10)]], plexAt(5, 70)).front).toBe(
      'netflix',
    );
  });

  it('puts a run under way in front, whatever is newer', () => {
    expect(
      walletOf(
        [
          ['netflix', linked(null, 1, true)],
          ['prime', linked(90, 80)],
        ],
        plexAt(5, 99),
      ).front,
    ).toBe('netflix');
  });

  it('is empty with nothing linked', () => {
    expect(walletOf([], null)).toEqual({ front: null, order: [] });
  });
});
