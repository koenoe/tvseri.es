import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';
import { isLive } from './appState';
import { SERVICE_COPY } from './serviceCopy';
import {
  serviceLook,
  serviceStateFrom,
  serviceStatusText,
} from './serviceState';

const LINKED: ConnectionStatus = {
  connected: true,
  lastSyncedAt: null,
  latest: null,
  profileName: 'Robin',
  recent: [],
  resumeFrom: null,
  status: 'ok',
  sync: null,
  total: 2542,
  unresolvedCount: 0,
  week: [],
};

const SIGNED_OUT: ConnectionStatus = {
  ...LINKED,
  lastSyncedAt: 1,
  status: 'signed-out',
};

describe('serviceStateFrom', () => {
  it('is not connected without a link, pairing while a code waits', () => {
    expect(serviceStateFrom(null, false, 'present')).toBe('none');
    expect(serviceStateFrom(null, false, 'missing')).toBe('none');
    expect(serviceStateFrom(null, true, 'present')).toBe('pairing');
  });

  it('checks the browser before it says anything about connecting', () => {
    const state = serviceStateFrom(null, false, 'checking');
    expect(state).toBe('checking');
    expect(serviceLook(state)).toBe('none');
  });

  it('is unavailable where the extension can’t run, only when not linked', () => {
    const state = serviceStateFrom(null, false, 'unsupported');
    expect(state).toBe('unavailable');
    expect(serviceLook(state)).toBe('unavailable');
    expect(serviceStateFrom(LINKED, false, 'unsupported')).toBe('wait');
  });

  it('waits after the link, like Plex before its first scrobble', () => {
    const state = serviceStateFrom(LINKED, false, 'checking');
    expect(state).toBe('wait');
    expect(isLive(serviceLook(state))).toBe(false);
  });

  it('turns live with the first sync', () => {
    const state = serviceStateFrom(
      { ...LINKED, lastSyncedAt: 1 },
      false,
      'checking',
    );
    expect(state).toBe('on');
    expect(isLive(serviceLook(state))).toBe(true);
  });

  it('asks to reconnect once Netflix signs the session out, like Plex’s broken URL', () => {
    const state = serviceStateFrom(SIGNED_OUT, false, 'present');
    expect(state).toBe('signed-out');
    expect(serviceLook(state)).toBe('broken');
    expect(serviceStateFrom(SIGNED_OUT, true, 'present')).toBe('pairing');
  });
});

describe('serviceStatusText', () => {
  it('names the profile once linked', () => {
    expect(serviceStatusText(SERVICE_COPY.netflix, 'wait', 'Robin')).toBe(
      'Waiting for the first sync · Robin',
    );
    expect(serviceStatusText(SERVICE_COPY.netflix, 'on', null)).toBe(
      'Syncing · last sync ',
    );
  });

  // It agrees with the Sync stopped pill: the healthy "Syncing" only when
  // the last run finished; "Sync stopped" first, as a phone cuts the end
  it('says a sync stopped, and when it last ran in full', () => {
    expect(serviceStatusText(SERVICE_COPY.netflix, 'on', 'Robin', true)).toBe(
      'Sync stopped · last full sync ',
    );
    expect(serviceStatusText(SERVICE_COPY.netflix, 'wait', 'Robin', true)).toBe(
      'Sync stopped · never synced in full',
    );
    expect(serviceStatusText(SERVICE_COPY.netflix, 'on', 'Robin', false)).toBe(
      'Syncing · Robin · last sync ',
    );
  });

  it('says why it can’t connect, or that it must reconnect', () => {
    expect(serviceStatusText(SERVICE_COPY.netflix, 'unavailable', null)).toBe(
      'Not available in this browser',
    );
    // the key words first: a phone's one line cuts the end
    expect(serviceStatusText(SERVICE_COPY.netflix, 'signed-out', 'Robin')).toBe(
      'Signed out · reconnect',
    );
  });
});

// A manual-sync service syncs at Sync now, never by itself each night
describe('serviceStatusText for a manual-sync service', () => {
  it('says when it last synced, not that it syncs', () => {
    expect(serviceStatusText(SERVICE_COPY.disney, 'on', 'Robin')).toBe(
      'Robin · last synced ',
    );
    expect(serviceStatusText(SERVICE_COPY.disney, 'on', null)).toBe(
      'Last synced ',
    );
  });

  it('says it never synced before its first sync', () => {
    expect(serviceStatusText(SERVICE_COPY.disney, 'wait', 'Robin')).toBe(
      'Never synced · Robin',
    );
  });

  it('says a stopped sync as any service does', () => {
    expect(serviceStatusText(SERVICE_COPY.disney, 'on', 'Robin', true)).toBe(
      'Sync stopped · last full sync ',
    );
  });
});
