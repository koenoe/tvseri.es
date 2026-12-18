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
  it('answers every service: linked with the popup’s words, not linked, or unknown', () => {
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

  it('marks a problem in its own words', () => {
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

  // The popup has no clock of the site's: its words read whole without a
  // moment, as Your services' rows once did (the rows now say the pass's)
  it('says a stopped run, a first sync to come and a manual sync never run, without a moment', () => {
    const { services } = extensionConnections({
      appletv: status({
        sync: {
          error: 'changed',
          films: 0,
          finishedAt: 2,
          notThisShow: 0,
          requestedAt: 1,
          skipped: 0,
          stalled: false,
          state: 'failed',
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 0,
        },
      }),
      disney: status({ lastSyncedAt: null }),
      paramount: status({ lastSyncedAt: null }),
    });
    expect(services.appletv).toMatchObject({
      problem: true,
      words: 'Sync stopped',
    });
    expect(services.paramount).toMatchObject({
      problem: false,
      words: 'First sync to start',
    });
    expect(services.disney).toMatchObject({
      problem: false,
      words: 'Never synced · manual sync',
    });
  });

  // The Connected apps line's words (`firstSyncWords`)
  it('says a first sync runs while it does, a manual sync’s too', () => {
    const running = status({
      lastSyncedAt: null,
      sync: {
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
      },
    });
    const { services } = extensionConnections({
      disney: running,
      netflix: running,
    });
    expect(services.netflix).toMatchObject({ words: 'First sync running' });
    expect(services.disney).toMatchObject({ words: 'First sync running' });
  });
});
