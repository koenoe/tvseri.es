import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';
import { isLive } from './appState';
import {
  passStatusLine,
  serviceLook,
  serviceStateFrom,
  serviceStatusText,
} from './serviceState';
import { DISNEY_PLUS } from './services/disney';
import { NETFLIX } from './services/netflix';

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
    expect(serviceStatusText(NETFLIX, 'wait', 'Robin')).toBe(
      'Waiting for the first sync · Robin',
    );
    expect(serviceStatusText(NETFLIX, 'on', null)).toBe('Syncing · last sync ');
  });

  // It agrees with the Sync stopped pill: the healthy "Syncing" only when
  // the last run finished; "Sync stopped" first, as a phone cuts the end
  it('says a sync stopped, and when it last ran in full', () => {
    expect(serviceStatusText(NETFLIX, 'on', 'Robin', true)).toBe(
      'Sync stopped · last full sync ',
    );
    expect(serviceStatusText(NETFLIX, 'wait', 'Robin', true)).toBe(
      'Sync stopped · never synced in full',
    );
    expect(serviceStatusText(NETFLIX, 'on', 'Robin', false)).toBe(
      'Syncing · Robin · last sync ',
    );
  });

  it('says why it can’t connect, or that it must reconnect', () => {
    expect(serviceStatusText(NETFLIX, 'unavailable', null)).toBe(
      'Not available in this browser',
    );
    // the key words first: a phone's one line cuts the end
    expect(serviceStatusText(NETFLIX, 'signed-out', 'Robin')).toBe(
      'Signed out · reconnect',
    );
  });
});

// A manual-sync service syncs at Sync now, never by itself each night
describe('serviceStatusText for a manual-sync service', () => {
  it('says when it last synced, not that it syncs', () => {
    expect(serviceStatusText(DISNEY_PLUS, 'on', 'Robin')).toBe(
      'Robin · last synced ',
    );
    expect(serviceStatusText(DISNEY_PLUS, 'on', null)).toBe('Last synced ');
  });

  it('says it never synced before its first sync', () => {
    expect(serviceStatusText(DISNEY_PLUS, 'wait', 'Robin')).toBe(
      'Never synced · Robin',
    );
  });

  it('says a stopped sync as any service does', () => {
    expect(serviceStatusText(DISNEY_PLUS, 'on', 'Robin', true)).toBe(
      'Sync stopped · last full sync ',
    );
  });
});

describe('passStatusLine', () => {
  const calm = {
    firstRunning: false,
    lastSyncedAt: 5,
    profile: 'Robin',
    stopped: false,
  } as const;

  it('leads a steady pass with its last sync, the profile after the moment', () => {
    expect(passStatusLine(NETFLIX, 'on', calm)).toEqual({
      after: ' · Robin',
      at: 5,
      text: 'Last sync ',
    });
    expect(passStatusLine(NETFLIX, 'on', { ...calm, profile: null })).toEqual({
      after: null,
      at: 5,
      text: 'Last sync ',
    });
  });

  it('says a first sync under way, before anything else', () => {
    expect(
      passStatusLine(NETFLIX, 'wait', { ...calm, firstRunning: true }),
    ).toEqual({
      after: null,
      at: null,
      text: 'Syncing your Netflix history now…',
    });
  });

  it('keeps the card’s words otherwise: a stop, a manual sync, a wait', () => {
    expect(passStatusLine(NETFLIX, 'on', { ...calm, stopped: true })).toEqual({
      after: null,
      at: 5,
      text: 'Sync stopped · last full sync ',
    });
    expect(passStatusLine(DISNEY_PLUS, 'on', calm).text).toBe(
      'Robin · last synced ',
    );
    expect(passStatusLine(NETFLIX, 'wait', calm)).toEqual({
      after: null,
      at: null,
      text: 'Waiting for the first sync · Robin',
    });
  });
});
