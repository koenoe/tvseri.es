import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { plexHeadOf, serviceHeadOf } from './passHead';

const AT = 1_000;

const run = (
  over: Partial<NonNullable<ConnectionStatus['sync']>> = {},
): NonNullable<ConnectionStatus['sync']> => ({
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
  ...over,
});

const failed = run({ error: 'failed', finishedAt: 2, state: 'failed' });

const headOf = (
  over: Partial<Pick<ConnectionStatus, 'lastSyncedAt' | 'status' | 'sync'>>,
) =>
  serviceHeadOf({
    connected: true,
    lastSyncedAt: AT,
    profileName: 'Robin',
    status: 'ok',
    sync: null,
    ...over,
  });

describe('a service’s head', () => {
  it('ends with the moment of its last sync, and leaves the profile to the account', () => {
    expect(headOf({})).toEqual({
      after: null,
      at: AT,
      dot: 'receiving',
      strong: true,
      text: 'Last sync ',
    });
  });

  it('says each other state in a few words, without a moment', () => {
    const first = { lastSyncedAt: null };
    const said = [
      headOf(first),
      headOf({ ...first, sync: run({ state: 'queued' }) }),
      headOf({ ...first, sync: run() }),
      headOf({ ...first, sync: failed }),
      // the next Sync now carries on: no fault
      headOf({ ...first, sync: run({ error: 'expired', state: 'failed' }) }),
      headOf({ sync: run() }),
      headOf({ sync: failed }),
      headOf({ sync: run({ stalled: true }) }),
      headOf({ status: 'signed-out', sync: failed }),
    ];
    expect(said.map(({ dot, text }) => [dot, text])).toEqual([
      ['wait', 'First sync to start'],
      ['running', 'First sync running'],
      ['running', 'First sync running'],
      ['dash', 'Sync stopped'],
      ['wait', 'Waiting for the first sync'],
      ['running', 'Syncing now'],
      ['dash', 'Sync stopped'],
      ['dash', 'Sync stopped'],
      ['need', 'Signed out'],
    ]);
    expect(said.every(({ after, at }) => after === null && at === null)).toBe(
      true,
    );
  });

  it('isn’t connected without a link, with the look its card has', () => {
    expect(serviceHeadOf(null)).toMatchObject({
      dot: 'none',
      text: 'Not connected',
    });
    expect(serviceHeadOf(null, 'unavailable').dot).toBe('dash');
  });
});

describe('Plex’s head', () => {
  it('says each state in a few words, the moment only once plays arrive', () => {
    expect(plexHeadOf('on', AT)).toEqual({
      after: null,
      at: AT,
      dot: 'receiving',
      strong: true,
      text: 'Last play ',
    });
    const said = (['wait', 'paused', 'broken', 'none'] as const).map((state) =>
      plexHeadOf(state, AT),
    );
    expect(said.map(({ at, dot, text }) => [at, dot, text])).toEqual([
      [null, 'wait', 'Waiting for its first play'],
      [null, 'paused', 'Paused'],
      [null, 'need', 'URL not working'],
      [null, 'none', 'Not connected'],
    ]);
  });
});
