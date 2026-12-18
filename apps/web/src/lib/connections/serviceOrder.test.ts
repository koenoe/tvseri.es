import { CONNECTION_PROVIDERS } from '@tvseri.es/utils';
import { describe, expect, it } from 'vitest';
import { serviceOrder } from './serviceOrder';

const LIVE = { connected: true };
const NOT_LINKED = { connected: false };

describe('serviceOrder: the streaming services in the member’s order', () => {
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

  it('puts linked apps before the rest, each in the fixed order', () => {
    expect(
      serviceOrder(
        { appletv: LIVE, bbc: LIVE, disney: NOT_LINKED, prime: LIVE },
        [],
      ).order,
    ).toEqual([
      'prime',
      'appletv',
      'bbc',
      // not linked (or unread: never guessed)
      'netflix',
      'disney',
      'hbomax',
      'paramount',
    ]);
  });

  it('orders each rank as Your services does, then the ones the member doesn’t have under More you can connect', () => {
    expect(
      serviceOrder(
        {
          appletv: LIVE,
          bbc: LIVE,
          disney: NOT_LINKED,
          hbomax: NOT_LINKED,
          netflix: LIVE,
          paramount: LIVE,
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
        'bbc',
        'prime',
        'appletv',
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
