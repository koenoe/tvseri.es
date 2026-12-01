import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionStatus,
} from '@tvseri.es/schemas';
import { serviceCardPill } from './cardPill';
import { serviceStateFrom } from './serviceState';

type Facts = Pick<
  ConnectionStatus,
  'connected' | 'lastSyncedAt' | 'status' | 'sync'
>;

/**
 * Problems first (a warning pill: signed out, a sync that stopped), then
 * linked apps (live, or waiting for the first sync), then the rest; within
 * each, the page's fixed order. Only from the server's statuses: a linked
 * state never asks the extension, and an unlinked one is ranked without it,
 * so nothing reorders once the browser is checked.
 */
const rankOf = (status: Facts | null | undefined): number => {
  if (!status?.connected) {
    return 2;
  }
  const state = serviceStateFrom(status, false, 'present');
  return serviceCardPill(state, status.sync)?.tone === 'warning' ? 0 : 1;
};

export function serviceOrder(
  statuses: Readonly<Partial<Record<ConnectionService, Facts | null>>>,
): ReadonlyArray<ConnectionService> {
  // A stable sort keeps the fixed order within a rank
  return [...CONNECTION_SERVICES].sort(
    (a, b) => rankOf(statuses[a]) - rankOf(statuses[b]),
  );
}
