import type {
  ConnectionService,
  ConnectionStatus,
  ConnectionSummary,
  WebhookStatus,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { plexStatusOf } from './plexPassView';
import type { PlexState } from './plexState';
import { listedRowSyncFacts, rowSyncFacts, rowSyncLine } from './rowSyncFacts';
import { serviceStatusOf } from './serviceState';
import { connectedService } from './services';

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

// The row asks what its pass asks (where the service's sync stands), so it
// reads the pass's own status: one dot and one set of words for both
const passLine = (service: ConnectionService, facts: ConnectionStatus) => {
  const { after, at, dot, text } = serviceStatusOf(
    connectedService(service),
    facts,
  );
  return { after: after ?? '', at, dot, text };
};

describe('rowSyncFacts: each service’s line in Your services, as its pass says it', () => {
  const cases: ReadonlyArray<
    readonly [string, ConnectionService, ConnectionStatus, boolean]
  > = [
    ['signed out', 'netflix', status({ status: 'signed-out' }), true],
    [
      'a run that stopped',
      'appletv',
      status({ sync: { ...RUN, error: 'changed', state: 'failed' } }),
      true,
    ],
    [
      'a first sync that stopped',
      'prime',
      status({
        lastSyncedAt: null,
        sync: { ...RUN, error: 'profile-changed', state: 'failed' },
      }),
      true,
    ],
    [
      'syncing, with its profile',
      'prime',
      status({ profileName: 'Robin' }),
      false,
    ],
    ['syncing, no profile', 'bbc', status({}), false],
    [
      'a first sync still to start',
      'paramount',
      status({ lastSyncedAt: null, profileName: 'Robin', sync: null }),
      false,
    ],
    [
      'a first sync under way',
      'netflix',
      status({
        lastSyncedAt: null,
        sync: { ...RUN, finishedAt: null, state: 'running' },
      }),
      false,
    ],
    ['a manual sync that ran', 'disney', status({ lastSyncedAt: 5 }), false],
    [
      'a manual sync that never ran',
      'disney',
      status({ lastSyncedAt: null, sync: null }),
      false,
    ],
  ];

  it.each(cases)(
    '%s: the pass’s dot and words',
    (_, service, facts, problem) => {
      expect(rowSyncFacts({ [service]: facts })[service]).toEqual({
        ...passLine(service, facts),
        linked: true,
        problem,
      });
    },
  );

  it('marks signed out with the pass’s fault dot, and a run under way with its pulse', () => {
    const facts = rowSyncFacts({
      bbc: status({ sync: { ...RUN, finishedAt: null, state: 'running' } }),
      netflix: status({ status: 'signed-out' }),
    });
    expect(facts.netflix).toMatchObject({ dot: 'need' });
    expect(facts.bbc).toMatchObject({ dot: 'running' });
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

describe('Plex’s line in Your services: its pass’s status', () => {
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

  const plexLine = (state: PlexState, lastReceivedAt: number | null) => {
    const { after, at, dot, text } = plexStatusOf(state, lastReceivedAt);
    return { after: after ?? '', at, dot, text };
  };

  it('says Receiving with the last scrobble’s moment', () => {
    expect(rowSyncFacts({}, plex({})).plex).toEqual({
      ...plexLine('on', 7),
      linked: true,
      problem: false,
    });
  });

  it('says waiting, paused and a refused URL as its pass does, the URL a problem', () => {
    expect(rowSyncFacts({}, plex({ lastReceivedAt: null })).plex).toEqual({
      ...plexLine('wait', null),
      linked: true,
      problem: false,
    });
    expect(rowSyncFacts({}, plex({ paused: true })).plex).toEqual({
      ...plexLine('paused', 7),
      linked: true,
      problem: false,
    });
    expect(rowSyncFacts({}, plex({ urlWorks: false })).plex).toEqual({
      ...plexLine('broken', 7),
      linked: true,
      problem: true,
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
      ...passLine('netflix', {
        ...status({ profileName: 'Robin' }),
        total: null,
      }),
      linked: true,
      problem: false,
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

describe('rowSyncLine: a linked service Where to watch can’t show in the region', () => {
  const syncing = {
    after: ' · Robin',
    at: 5,
    dot: 'receiving',
    linked: true,
    problem: false,
    text: 'Syncing · last sync ',
  } as const;

  it('says so after its words, keeping the pass’s dot', () => {
    expect(rowSyncLine(syncing, false, 'the Netherlands')).toEqual({
      at: 5,
      dot: 'receiving',
      problem: false,
      tail: ' · Robin · not on Where to watch in the Netherlands',
      text: 'Syncing · last sync ',
    });
  });

  it('leaves a service the region lists as it is', () => {
    expect(rowSyncLine(syncing, true, 'the Netherlands')).toEqual({
      at: 5,
      dot: 'receiving',
      problem: false,
      tail: ' · Robin',
      text: 'Syncing · last sync ',
    });
  });

  it('keeps a problem in its own words: that’s what to act on', () => {
    const problem = {
      after: '',
      at: null,
      dot: 'need',
      linked: true,
      problem: true,
      text: 'Signed out · reconnect',
    } as const;
    expect(rowSyncLine(problem, false, 'the Netherlands')).toEqual({
      at: null,
      dot: 'need',
      problem: true,
      tail: '',
      text: 'Signed out · reconnect',
    });
  });
});
