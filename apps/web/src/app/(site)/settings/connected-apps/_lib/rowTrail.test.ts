import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';
import { plexTrail, serviceTrail } from './rowTrail';

type Sync = NonNullable<ConnectionStatus['sync']>;

const DONE: Sync = {
  error: null,
  films: 0,
  finishedAt: 1_763_100_000_000,
  notThisShow: 0,
  requestedAt: 1_763_099_000_000,
  skipped: 0,
  stalled: false,
  state: 'ok',
  unresolved: 0,
  unresolvedOverflow: 0,
  written: 2,
};

/** A live service, synced, nothing to say beyond its week */
const LIVE = {
  open: false,
  review: 0,
  state: 'on',
  sync: DONE,
  syncNow: false,
  week: 4,
} as const;

describe('serviceTrail: a service row’s right side', () => {
  it('says how many episodes came in this week, and what waits for review', () => {
    expect(serviceTrail(LIVE)).toEqual({ kind: 'facts', review: 0, week: 4 });
    expect(serviceTrail({ ...LIVE, review: 3, week: 12 })).toEqual({
      kind: 'facts',
      review: 3,
      week: 12,
    });
  });

  it('says nothing for a quiet week with nothing to review', () => {
    expect(serviceTrail({ ...LIVE, week: 0 })).toEqual({ kind: 'none' });
    // the week is unknown until the browser knows its day
    expect(serviceTrail({ ...LIVE, week: null })).toEqual({ kind: 'none' });
  });

  it('asks to connect again once the service signed the session out', () => {
    expect(serviceTrail({ ...LIVE, state: 'signed-out', week: 0 })).toEqual({
      action: 'connect-again',
      kind: 'action',
    });
  });

  it('offers Sync now while the first sync waits to be asked for', () => {
    expect(
      serviceTrail({ ...LIVE, state: 'wait', sync: null, syncNow: true }),
    ).toEqual({ action: 'sync-now', kind: 'action' });
    // an admin may sync a live link at any time: not a next step
    expect(serviceTrail({ ...LIVE, syncNow: true })).toEqual({
      kind: 'facts',
      review: 0,
      week: 4,
    });
  });

  it('leaves the next step to the open body, which holds the same action', () => {
    expect(
      serviceTrail({ ...LIVE, open: true, state: 'signed-out', week: 0 }),
    ).toEqual({ kind: 'none' });
    expect(
      serviceTrail({
        ...LIVE,
        open: true,
        state: 'wait',
        sync: null,
        syncNow: true,
        week: 0,
      }),
    ).toEqual({ kind: 'none' });
  });

  it('shows a run as it goes: queued, then the episodes written so far', () => {
    expect(
      serviceTrail({ ...LIVE, sync: { ...DONE, state: 'queued', written: 0 } }),
    ).toEqual({ kind: 'queued' });
    expect(
      serviceTrail({
        ...LIVE,
        state: 'wait',
        sync: { ...DONE, state: 'running', written: 37 },
      }),
    ).toEqual({ kind: 'running', written: 37 });
    // open, the run still shows: it isn't an action
    expect(
      serviceTrail({
        ...LIVE,
        open: true,
        review: 3,
        sync: { ...DONE, state: 'running', written: 1 },
      }),
    ).toEqual({ kind: 'running', written: 1 });
  });

  it('says a sync didn’t finish without pushing an action, keeping the review count', () => {
    expect(
      serviceTrail({
        ...LIVE,
        review: 3,
        sync: { ...DONE, error: 'rate-limited', state: 'failed' },
      }),
    ).toEqual({ kind: 'warn', review: 3 });
    expect(
      serviceTrail({
        ...LIVE,
        sync: { ...DONE, stalled: true, state: 'running' },
      }),
    ).toEqual({ kind: 'warn', review: 0 });
  });

  it('leaves a sign-out’s failed sync to Connect again', () => {
    expect(
      serviceTrail({
        ...LIVE,
        state: 'signed-out',
        sync: { ...DONE, error: 'signed-out', state: 'failed' },
      }),
    ).toEqual({ action: 'connect-again', kind: 'action' });
  });

  it('says nothing before a link, or while a code waits', () => {
    for (const state of [
      'checking',
      'none',
      'unavailable',
      'pairing',
    ] as const) {
      expect(
        serviceTrail({ ...LIVE, review: 0, state, sync: null, week: null }),
      ).toEqual({ kind: 'none' });
    }
  });
});

describe('plexTrail: the Plex row’s right side', () => {
  it('asks for a new URL when the edge refuses this one', () => {
    expect(plexTrail({ open: false, state: 'broken', week: 2 })).toEqual({
      action: 'new-url',
      kind: 'action',
    });
    expect(plexTrail({ open: true, state: 'broken', week: 2 })).toEqual({
      kind: 'none',
    });
  });

  it('counts this week’s scrobbles only while receiving', () => {
    expect(plexTrail({ open: false, state: 'on', week: 2 })).toEqual({
      kind: 'facts',
      review: 0,
      week: 2,
    });
    expect(plexTrail({ open: false, state: 'paused', week: 2 })).toEqual({
      kind: 'none',
    });
    expect(plexTrail({ open: false, state: 'wait', week: null })).toEqual({
      kind: 'none',
    });
  });
});
