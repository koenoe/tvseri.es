import type { ConnectionStatus } from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS } from '@tvseri.es/utils';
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

describe('serviceOrder: the streaming services, problems first, then in the member’s order', () => {
  it('keeps the page’s fixed order when nothing sets them apart', () => {
    expect(serviceOrder({}, [])).toEqual({
      more: 0,
      order: [
        'netflix',
        'prime',
        'disney',
        'hbomax',
        'paramount',
        'appletv',
        'bbc',
      ],
    });
  });

  it('puts what needs the member first, then linked apps, then the rest, each in the fixed order', () => {
    expect(
      serviceOrder(
        {
          appletv: status({
            sync: { ...RUN, error: 'changed', state: 'failed' },
          }),
          bbc: LIVE,
          disney: NOT_LINKED,
          hbomax: status({ lastSyncedAt: null, sync: null }),
          netflix: NOT_LINKED,
          paramount: status({ status: 'signed-out' }),
          prime: LIVE,
        },
        [],
      ).order,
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

  it('orders each rank as Your services does, then the ones the member doesn’t have under More you can connect', () => {
    // rae: Netflix 1st (signed out), BBC iPlayer, Prime Video, Disney+,
    // Apple TV+ (stopped), Paramount+ (waiting); no HBO Max
    expect(
      serviceOrder(
        {
          appletv: status({
            sync: { ...RUN, error: 'changed', state: 'failed' },
          }),
          bbc: LIVE,
          disney: NOT_LINKED,
          hbomax: NOT_LINKED,
          netflix: status({ status: 'signed-out' }),
          paramount: status({ lastSyncedAt: null, sync: null }),
          prime: LIVE,
        },
        (
          ['netflix', 'bbc', 'prime', 'disney', 'appletv', 'paramount'] as const
        ).map((service) => CONNECTION_PROVIDERS[service]),
      ),
    ).toEqual({
      more: 6,
      order: [
        'netflix',
        'appletv',
        'bbc',
        'prime',
        'paramount',
        'disney',
        'hbomax',
      ],
    });
  });

  it('places a status the API didn’t answer with the not linked, as its card fails in place', () => {
    expect(serviceOrder({ netflix: null, prime: LIVE }, []).order[0]).toBe(
      'prime',
    );
  });
});

describe('serviceOrder without manual-sync services: the welcome’s Bring in the rest', () => {
  const provider = (id: number, name: string) => ({ id, name });
  const welcome = (
    picked: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  ) => serviceOrder({}, picked, { manual: false }).order;

  it('offers Netflix, Prime Video and HBO Max first with nothing picked', () => {
    expect(welcome([])).toEqual([
      'netflix',
      'prime',
      'hbomax',
      'paramount',
      'appletv',
      'bbc',
    ]);
  });

  it('leads with the picked services that sync, in the member’s order', () => {
    expect(welcome([provider(38, 'BBC iPlayer')])).toEqual([
      'bbc',
      'netflix',
      'prime',
      'hbomax',
      'paramount',
      'appletv',
    ]);
    expect(
      welcome([
        provider(350, 'Apple TV+'),
        provider(531, 'Paramount+'),
        provider(38, 'BBC iPlayer'),
        provider(8, 'Netflix'),
      ]),
    ).toEqual(['appletv', 'paramount', 'bbc', 'netflix', 'prime', 'hbomax']);
  });

  it('never offers Disney+, picked or not', () => {
    expect(welcome([provider(337, 'Disney+')])).not.toContain('disney');
  });

  it('leaves out a picked service that can’t sync', () => {
    expect(welcome([provider(9999, 'ITVX')])).toEqual(welcome([]));
  });
});
