import type { ConnectionStatus } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';
import { serviceOrder } from './serviceOrder';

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

const status = (
  facts: Partial<Pick<ConnectionStatus, 'lastSyncedAt' | 'status' | 'sync'>>,
): Pick<
  ConnectionStatus,
  'connected' | 'lastSyncedAt' | 'status' | 'sync'
> => ({
  connected: true,
  lastSyncedAt: 1,
  status: 'ok',
  sync: RUN,
  ...facts,
});

const LIVE = status({});
const NOT_LINKED = {
  connected: false,
  lastSyncedAt: null,
  status: null,
  sync: null,
} as const;

describe('serviceOrder: the streaming services, problems first', () => {
  it('keeps the page’s fixed order when nothing sets them apart', () => {
    expect(serviceOrder({})).toEqual([
      'netflix',
      'prime',
      'disney',
      'hbomax',
      'paramount',
      'appletv',
      'bbc',
    ]);
  });

  it('puts what needs the member first, then linked apps, then the rest, each in the fixed order', () => {
    expect(
      serviceOrder({
        appletv: status({
          sync: { ...RUN, error: 'changed', state: 'failed' },
        }),
        bbc: LIVE,
        disney: NOT_LINKED,
        hbomax: status({ lastSyncedAt: null, sync: null }),
        netflix: NOT_LINKED,
        paramount: status({ status: 'signed-out' }),
        prime: LIVE,
      }),
    ).toEqual([
      // problems: signed out, a sync that stopped
      'paramount',
      'appletv',
      // linked: live, or waiting for its first sync
      'prime',
      'hbomax',
      'bbc',
      // not linked (or unread: never guessed)
      'netflix',
      'disney',
    ]);
  });

  it('places a status the API didn’t answer with the not linked, as its card fails in place', () => {
    expect(serviceOrder({ netflix: null, prime: LIVE })[0]).toBe('prime');
  });
});
