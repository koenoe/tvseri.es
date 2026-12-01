import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';
import { plexCardPill, serviceCardPill } from './cardPill';

type Sync = NonNullable<ConnectionStatus['sync']>;

const DONE: Sync = {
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
  written: 3,
};

const NEEDS_YOU = { tone: 'warning', word: 'Needs you' } as const;
const STOPPED = { tone: 'warning', word: 'Sync stopped' } as const;

describe('serviceCardPill: what a closed card’s pill says', () => {
  it('says Connected for a live link, Unavailable where the browser can’t connect', () => {
    expect(serviceCardPill('on', DONE)).toEqual({
      tone: 'connected',
      word: 'Connected',
    });
    expect(serviceCardPill('unavailable', null)).toEqual({
      tone: 'unavailable',
      word: 'Unavailable',
    });
  });

  it('says nothing the status line already says', () => {
    for (const state of ['none', 'wait', 'pairing', 'checking'] as const) {
      expect(serviceCardPill(state, null)).toBeNull();
    }
  });

  it('flags a problem the member has to fix: signed out, or a profile that changed', () => {
    expect(serviceCardPill('signed-out', null)).toEqual(NEEDS_YOU);
    expect(
      serviceCardPill('on', {
        ...DONE,
        error: 'profile-changed',
        state: 'failed',
      }),
    ).toEqual(NEEDS_YOU);
  });

  // The body says there's nothing to do (the service changed, it's busy):
  // still a problem to see at a glance, without asking for anything
  it('flags a sync that stopped on the service’s side without asking the member', () => {
    expect(
      serviceCardPill('on', { ...DONE, error: 'changed', state: 'failed' }),
    ).toEqual(STOPPED);
    expect(
      serviceCardPill('wait', {
        ...DONE,
        error: 'rate-limited',
        state: 'failed',
      }),
    ).toEqual(STOPPED);
    expect(
      serviceCardPill('on', { ...DONE, stalled: true, state: 'running' }),
    ).toEqual(STOPPED);
    // a run under way is fine
    expect(serviceCardPill('wait', { ...DONE, state: 'running' })).toBeNull();
  });
});

describe('plexCardPill', () => {
  it('flags a URL the edge refuses, says Connected while live', () => {
    expect(plexCardPill('broken')).toEqual(NEEDS_YOU);
    expect(plexCardPill('on')).toEqual({
      tone: 'connected',
      word: 'Connected',
    });
    expect(plexCardPill('paused')).toEqual({
      tone: 'connected',
      word: 'Connected',
    });
    expect(plexCardPill('wait')).toBeNull();
    expect(plexCardPill('none')).toBeNull();
  });
});

// A manual-sync service's token ran out mid-run: the next Sync now carries
// on, nothing went wrong
describe('serviceCardPill for a run whose token ran out', () => {
  it('says Connected, not Sync stopped', () => {
    const expired: Sync = {
      ...DONE,
      error: 'expired',
      finishedAt: 2,
      state: 'failed',
    };
    expect(serviceCardPill('on', expired)).toEqual({
      tone: 'connected',
      word: 'Connected',
    });
    expect(serviceCardPill('wait', expired)).toBeNull();
  });
});
