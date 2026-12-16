import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';

import { serviceCardPill } from './cardPill';
import { connectOrder } from './connectOrder';
import { serviceStateFrom } from './serviceState';

type Facts = Pick<
  ConnectionStatus,
  'connected' | 'lastSyncedAt' | 'status' | 'sync'
>;

/** The first rank under "More you can connect": services the member doesn't have */
const MORE = 3;

/**
 * Problems first (a warning pill: signed out, a sync that stopped), then
 * linked apps (live, or waiting for the first sync), then the ones in the
 * member's services, then the rest. Only from the server's statuses: a
 * linked state never asks the extension, and an unlinked one is ranked
 * without it, so nothing reorders once the browser is checked.
 */
const rankOf = (status: Facts | null | undefined, yours: boolean): number => {
  if (!status?.connected) {
    return yours ? 2 : MORE;
  }
  const state = serviceStateFrom(status, false, 'present');
  return serviceCardPill(state, status.sync)?.tone === 'warning' ? 0 : 1;
};

/**
 * The cards' order, Settings' Connected apps and the welcome's alike: by
 * rank, and within one in the connect order (`connectOrder`: the member's
 * order, then the fixed one). `more`: where "More you can connect" starts, the
 * length when nothing is under it. `manual: false` leaves out the services
 * that sync only by hand (the welcome never offers them).
 */
export function serviceOrder(
  statuses: Readonly<Partial<Record<ConnectionService, Facts | null>>>,
  /** The member's services (Your services), in their order */
  list: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  { manual = true }: Readonly<{ manual?: boolean }> = {},
): Readonly<{ more: number; order: ReadonlyArray<ConnectionService> }> {
  const yours = list.flatMap((provider) => connectionServiceOf(provider) ?? []);
  // a stable sort: within a rank, the connect order
  const ranked = connectOrder(list, { manual })
    .map((service) => ({
      rank: rankOf(statuses[service], yours.includes(service)),
      service,
    }))
    .sort((a, b) => a.rank - b.rank);
  const more = ranked.findIndex(({ rank }) => rank === MORE);
  return {
    more: more === -1 ? ranked.length : more,
    order: ranked.map(({ service }) => service),
  };
}
