import type {
  ConnectionStatus,
  ConnectionSummary,
  WebhookStatus,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  listedRowSyncFacts,
  regionShowsRow,
  rowSyncFacts,
  rowSyncKeyOf,
  rowSyncLine,
  showsSyncedNote,
} from './rowSync';

type Sync = NonNullable<ConnectionStatus['sync']>;

const RUN: Sync = {
  error: null,
  films: 0,
  finishedAt: 2,
  notThisShow: 0,
  requestedAt: 1,
  skipped: 0,
  stalled: false,
  state: 'ok',
  unresolved: 0,
  unresolvedOverflow: 0,
  written: 0,
};

const status = (facts: Partial<ConnectionStatus>): ConnectionStatus => ({
  connected: true,
  lastSyncedAt: 1,
  latest: null,
  profileName: null,
  recent: [],
  resumeFrom: null,
  status: 'ok',
  sync: RUN,
  total: null,
  unresolvedCount: 0,
  week: [],
  ...facts,
});

describe('rowSyncFacts: each service’s line in Your services, from the cards’ statuses', () => {
  it('says a problem with its key words first, as a phone’s one line keeps them', () => {
    const facts = rowSyncFacts({
      appletv: status({ sync: { ...RUN, error: 'changed', state: 'failed' } }),
      netflix: status({ status: 'signed-out' }),
      prime: status({
        sync: { ...RUN, error: 'profile-changed', state: 'failed' },
      }),
    });
    expect(facts.netflix).toEqual({
      linked: true,
      tone: 'problem',
      words: 'Signed out · reconnect',
    });
    expect(facts.appletv).toEqual({
      linked: true,
      tone: 'problem',
      words: 'Sync stopped',
    });
    expect(facts.prime).toEqual({
      linked: true,
      tone: 'problem',
      words: 'Sync stopped',
    });
  });

  it('says Syncing with the profile as the card names it, and the first sync still to come', () => {
    const facts = rowSyncFacts({
      bbc: status({}),
      paramount: status({
        lastSyncedAt: null,
        profileName: 'Robin',
        sync: null,
      }),
      prime: status({ profileName: 'Robin' }),
    });
    expect(facts.bbc).toEqual({
      linked: true,
      tone: 'syncing',
      words: 'Syncing',
    });
    expect(facts.prime).toEqual({
      linked: true,
      tone: 'syncing',
      words: 'Syncing · Robin',
    });
    expect(facts.paramount).toEqual({
      linked: true,
      tone: 'waiting',
      words: 'First sync to start',
    });
  });

  it('says a service that isn’t linked can be, and leaves out one whose status didn’t load', () => {
    const facts = rowSyncFacts({
      disney: status({ connected: false, status: null, sync: null }),
      hbomax: null,
    });
    expect(facts.disney).toEqual({ linked: false });
    expect(facts.hbomax).toBeUndefined();
  });
});

describe('a manual-sync service (Disney+)', () => {
  it('says when it last synced first, then that it syncs by hand, never Syncing, in the quiet tone', () => {
    expect(
      rowSyncFacts({ disney: status({ lastSyncedAt: 5 }) }).disney,
    ).toEqual({
      after: ' · manual sync',
      at: 5,
      linked: true,
      tone: 'quiet',
      words: 'Synced ',
    });
  });

  it('says it never synced, once linked', () => {
    expect(
      rowSyncFacts({ disney: status({ lastSyncedAt: null, sync: null }) })
        .disney,
    ).toEqual({
      linked: true,
      tone: 'quiet',
      words: 'Never synced · manual sync',
    });
  });

  it('still says a problem first', () => {
    expect(
      rowSyncFacts({ disney: status({ status: 'signed-out' }) }).disney,
    ).toEqual({
      linked: true,
      tone: 'problem',
      words: 'Signed out · reconnect',
    });
  });
});

describe('rowSyncLine: a linked service Where to watch can’t show in the region', () => {
  it('says so after a manual sync’s date and words', () => {
    expect(
      rowSyncLine(
        {
          after: ' · manual sync',
          at: 5,
          linked: true,
          tone: 'quiet',
          words: 'Synced ',
        },
        false,
        'the Netherlands',
      ),
    ).toEqual({
      at: 5,
      tail: ' · manual sync · not on Where to watch in the Netherlands',
      tone: 'quiet',
      words: 'Synced ',
    });
  });

  const syncing = { linked: true, tone: 'syncing', words: 'Syncing' } as const;

  it('says so after its state, in the quiet tone', () => {
    expect(rowSyncLine(syncing, false, 'the Netherlands')).toEqual({
      tail: ' · not on Where to watch in the Netherlands',
      tone: 'quiet',
      words: 'Syncing',
    });
  });

  it('leaves a service the region lists as it is', () => {
    expect(rowSyncLine(syncing, true, 'the Netherlands')).toEqual({
      tail: '',
      tone: 'syncing',
      words: 'Syncing',
    });
  });

  it('keeps a problem in its own words: that’s what to act on', () => {
    const problem = {
      linked: true,
      tone: 'problem',
      words: 'Sync stopped',
    } as const;
    expect(rowSyncLine(problem, false, 'the Netherlands')).toEqual({
      tail: '',
      tone: 'problem',
      words: 'Sync stopped',
    });
  });
});

describe('Plex’s line in Your services: the media server card’s state, in its own words', () => {
  const plex = (facts: Partial<WebhookStatus>): WebhookStatus =>
    ({
      connected: true,
      lastAccount: null,
      lastReceivedAt: 7,
      onlyAccount: null,
      paused: false,
      recent: [],
      urlWorks: true,
      ...facts,
    }) as WebhookStatus;

  it('says Receiving with the last scrobble’s moment', () => {
    expect(rowSyncFacts({}, plex({})).plex).toEqual({
      at: 7,
      linked: true,
      tone: 'syncing',
      words: 'Receiving · last scrobble ',
    });
  });

  it('says waiting, paused and a broken URL as the card does', () => {
    expect(rowSyncFacts({}, plex({ lastReceivedAt: null })).plex).toEqual({
      linked: true,
      tone: 'waiting',
      words: 'Waiting for the first scrobble',
    });
    expect(rowSyncFacts({}, plex({ paused: true })).plex).toEqual({
      linked: true,
      tone: 'paused',
      words: 'Paused · Plex plays aren’t marked',
    });
    expect(rowSyncFacts({}, plex({ urlWorks: false })).plex).toEqual({
      linked: true,
      tone: 'problem',
      words: 'This URL isn’t working · create a new URL',
    });
  });

  it('says it can be connected when it isn’t, and says nothing when the status didn’t load', () => {
    expect(
      rowSyncFacts({}, { connected: false } as WebhookStatus).plex,
    ).toEqual({ linked: false });
    expect(rowSyncFacts({}, null).plex).toBeUndefined();
  });
});

describe('listedRowSyncFacts: the rows from the one list of the viewer’s links (the app’s answer)', () => {
  const summary = (facts: Partial<ConnectionSummary>): ConnectionSummary =>
    ({
      lastSyncedAt: 1,
      profileName: null,
      service: 'netflix',
      status: 'ok',
      sync: RUN,
      unresolvedCount: 0,
      ...facts,
    }) as ConnectionSummary;

  it('words a listed service as its card’s status would, and every other one as not linked yet', () => {
    const facts = listedRowSyncFacts(
      [summary({ profileName: 'Robin', service: 'netflix' })],
      null,
    );
    expect(facts.netflix).toEqual({
      linked: true,
      tone: 'syncing',
      words: 'Syncing · Robin',
    });
    expect(facts.prime).toEqual({ linked: false });
    expect(facts.disney).toEqual({ linked: false });
    expect(facts.plex).toBeUndefined();
  });

  it('leaves every service out when the list didn’t load, so no row guesses; Plex keeps its own', () => {
    const facts = listedRowSyncFacts(null, {
      connected: false,
    } as WebhookStatus);
    expect(facts).toEqual({ plex: { linked: false } });
  });
});

describe('a row’s key, region and note', () => {
  it('links a service that can sync and TMDB’s Plex, never a plan of one or another service', () => {
    expect(rowSyncKeyOf({ id: 8, name: 'Netflix' })).toBe('netflix');
    expect(rowSyncKeyOf({ id: 538, name: 'Plex' })).toBe('plex');
    expect(
      rowSyncKeyOf({ id: 1796, name: 'Netflix Standard with Ads' }),
    ).toBeNull();
    expect(rowSyncKeyOf({ id: 41, name: 'ITVX' })).toBeNull();
  });

  it('finds a service in the region under its plan with ads too; Plex needs no region', () => {
    const shows = regionShowsRow([
      { id: 1796, name: 'Netflix Standard with Ads' },
    ]);
    expect(shows('netflix')).toBe(true);
    expect(shows('bbc')).toBe(false);
    expect(shows('plex')).toBe(true);
  });

  it('shows the note while any of the list’s services can sync, not for Plex alone', () => {
    expect(showsSyncedNote([{ id: 8, name: 'Netflix' }])).toBe(true);
    expect(
      showsSyncedNote([
        { id: 538, name: 'Plex' },
        { id: 41, name: 'ITVX' },
      ]),
    ).toBe(false);
  });
});
