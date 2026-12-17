import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { welcomeNeedingYou } from './welcomeNeedingYou';

const RUNNING: ConnectionStatus['sync'] = {
  error: null,
  films: 0,
  finishedAt: null,
  notThisShow: 0,
  requestedAt: 1,
  skipped: 0,
  stalled: false,
  state: 'running',
  unresolved: 0,
  unresolvedOverflow: 0,
  written: 0,
};

const linked = (lastSyncedAt: number | null, running = false) => ({
  connected: true,
  lastSyncedAt,
  sync: running ? RUNNING : null,
});

describe('welcomeNeedingYou: the card the welcome opens on its own', () => {
  it('opens a service just linked whose first sync is still to start', () => {
    const statuses = { prime: linked(null) };
    expect(
      welcomeNeedingYou(['netflix', 'prime'], (id) => statuses[id as 'prime']),
    ).toBe('prime');
  });

  it('takes the first in the step’s order, never ranking by state', () => {
    const statuses = { netflix: linked(null), prime: linked(null) };
    expect(
      welcomeNeedingYou(
        ['prime', 'netflix'],
        (id) => statuses[id as 'prime' | 'netflix'],
      ),
    ).toBe('prime');
  });

  it('opens none once a sync ran or runs, nor for a service not linked', () => {
    const statuses = {
      bbc: linked(null, true),
      netflix: linked(1),
      prime: { connected: false, lastSyncedAt: null, sync: null },
    };
    expect(
      welcomeNeedingYou(
        ['netflix', 'bbc', 'prime', 'hbomax'],
        (id) => statuses[id as keyof typeof statuses],
      ),
    ).toBe('');
  });
});
