import type { ConnectionStatus } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const reads = vi.hoisted(() => ({
  loadServiceReads: vi.fn(),
  statuses: {} as Record<string, unknown>,
}));

vi.mock('@/lib/connections/loadPlex', () => ({
  loadPlexStatus: async () => null,
}));
vi.mock('@/lib/connections/loadStatuses', () => ({
  loadConnectionStatusOrNull: async (_token: string, service: string) =>
    reads.statuses[service] ?? null,
}));
vi.mock('@/lib/connections/passReads', () => ({
  loadServiceReads: reads.loadServiceReads,
}));
vi.mock('@/lib/welcome/broughtIn', () => ({
  loadBroughtIn: async () => [],
}));
vi.mock('@/lib/getBaseUrl', () => ({
  default: () => 'https://www.tvseri.es',
}));

const { loadWelcomeConnections } = await import('./loadConnections');

/** Netflix linked, its first sync still to start */
const LINKED: ConnectionStatus = {
  connected: true,
  lastSyncedAt: null,
  latest: null,
  profileName: 'Robin',
  recent: [],
  resumeFrom: null,
  status: 'ok',
  sync: null,
  total: 0,
  unresolvedCount: 0,
  week: [],
};

beforeEach(() => {
  reads.statuses = { netflix: LINKED };
  reads.loadServiceReads.mockReset();
  reads.loadServiceReads.mockResolvedValue({
    lastWatched: null,
    posters: [],
    week: { marks: [], title: 'This week' },
  });
});

describe('loadWelcomeConnections', () => {
  it('draws the linked service as a pass and the rest as rows on Chromium', async () => {
    const connections = await loadWelcomeConnections('token', undefined);
    expect(connections.services.netflix?.card.state).not.toBe('none');
    expect(connections.services.netflix?.status?.connected).toBe(true);
    expect(connections.services.prime?.card.state).toBe('none');
    expect(connections.services.prime?.status).toBeNull();
    expect(connections.services.disney).toBeUndefined();
  });

  it('draws a service that syncs only by hand once linked, and says nothing comes in by itself', async () => {
    reads.statuses = { disney: { ...LINKED, lastSyncedAt: 5 } };
    const { foot, services } = await loadWelcomeConnections('token', undefined);
    expect(services.disney?.card.state).not.toBe('none');
    expect(foot).toEqual({
      label: 'Go to Home',
      line: 'Nothing comes in until Sync now.',
      primary: false,
    });
  });

  it('says what the link means at the foot off Chromium too, without its passes', async () => {
    const chromium = await loadWelcomeConnections('token', undefined);
    const phone = await loadWelcomeConnections('token', undefined, {
      includeServices: false,
    });
    expect(phone.services).toEqual({});
    expect(phone.foot.label).toBe('Go to Home');
    expect(phone.foot).toEqual(chromium.foot);
    expect(reads.loadServiceReads).toHaveBeenCalledTimes(1);
  });

  it('keeps a linked service whose reads failed as a row, not the whole step', async () => {
    reads.loadServiceReads.mockRejectedValue(new Error('down'));
    const connections = await loadWelcomeConnections('token', undefined);
    expect(connections.services.netflix?.card.state).toBe('none');
    expect(connections.services.netflix?.status).toBeNull();
  });
});
