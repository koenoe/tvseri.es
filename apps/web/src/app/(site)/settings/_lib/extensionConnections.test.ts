import { CONNECTION_SERVICES, type ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { extensionConnections } from './extensionConnections';

const status = (facts: Partial<ConnectionStatus>): ConnectionStatus => ({
  connected: true,
  lastSyncedAt: 1,
  latest: null,
  profileName: null,
  recent: [],
  resumeFrom: null,
  status: 'ok',
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
  ...facts,
});

describe('extensionConnections: what the extension shows, from the cards’ statuses', () => {
  it('answers every service: linked with its row’s words, not linked, or unknown', () => {
    const { services } = extensionConnections({
      bbc: null,
      netflix: status({ profileName: 'Robin' }),
      prime: status({ connected: false }),
    });
    expect(Object.keys(services).sort()).toEqual(
      [...CONNECTION_SERVICES].sort(),
    );
    expect(services.netflix).toEqual({
      linked: true,
      problem: false,
      profile: 'Robin',
      words: 'Syncing · Robin',
    });
    expect(services.prime).toEqual({ linked: false });
    // Didn't load (or wasn't asked): the extension keeps what it knew
    expect(services.bbc).toBeNull();
    expect(services.appletv).toBeNull();
  });

  it('marks a problem, in the words Your services uses', () => {
    const { services } = extensionConnections({
      netflix: status({ status: 'signed-out' }),
    });
    expect(services.netflix).toEqual({
      linked: true,
      problem: true,
      profile: null,
      words: 'Signed out · reconnect',
    });
  });

  it('says a manual-sync service has synced without a moment to format', () => {
    const { services } = extensionConnections({
      disney: status({ lastSyncedAt: 5, profileName: 'Robin' }),
    });
    expect(services.disney).toEqual({
      linked: true,
      problem: false,
      profile: 'Robin',
      words: 'Synced · manual sync',
    });
  });
});
