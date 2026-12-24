import 'server-only';

import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionSummary,
  type WebhookStatus,
} from '@tvseri.es/schemas';
import type { ServiceStatuses } from '@/lib/connections/connectedAppsLine';
import { plexStatusOf } from '@/lib/connections/plexPassView';
import { plexStateOf } from '@/lib/connections/plexState';
import type {
  LinkedFact,
  RowSyncFact,
  RowSyncFacts,
  RowSyncKey,
} from '@/lib/connections/rowSync';
import {
  factsOf,
  type RowStatus,
  type StatusFacts,
  serviceStatusOf,
} from '@/lib/connections/serviceState';
import { connectedService } from '@/lib/connections/services';
import { syncStopped } from '@/lib/connections/syncState';

const linkedFact = (
  { after, at, dot, text }: RowStatus,
  problem: boolean,
): LinkedFact => ({ after: after ?? '', at, dot, linked: true, problem, text });

/** The service's pass status, a sign-out or a stopped run a problem */
const serviceFact = (
  service: ConnectionService,
  status: StatusFacts,
): RowSyncFact =>
  linkedFact(
    serviceStatusOf(connectedService(service), status),
    status.status === 'signed-out' || syncStopped(status.sync),
  );

/** Plex's pass status, a refused URL a problem */
const plexFact = (status: WebhookStatus): RowSyncFact => {
  const state = plexStateOf(status);
  if (state === 'none') {
    return { linked: false };
  }
  return linkedFact(
    {
      ...plexStatusOf(state, status.connected ? status.lastReceivedAt : null),
      after: null,
    },
    state === 'broken',
  );
};

/**
 * Each connectable service's line, from the same statuses the cards read,
 * and Plex's from its card's. A status that didn't load is left out: the row
 * then says nothing rather than guess.
 */
export function rowSyncFacts(
  statuses: ServiceStatuses,
  plex: WebhookStatus | null = null,
): RowSyncFacts {
  const facts: Partial<Record<RowSyncKey, RowSyncFact>> = {};
  if (plex) {
    facts.plex = plexFact(plex);
  }
  for (const [service, status] of Object.entries(statuses) as Array<
    [ConnectionService, ServiceStatuses[ConnectionService]]
  >) {
    if (status) {
      facts[service] = status.connected
        ? serviceFact(service, status)
        : { linked: false };
    }
  }
  return facts;
}

/**
 * Each row's facts from the API's one list of the viewer's links (the
 * native app's answer, which reads them all at once): a service the list
 * doesn't hold isn't linked; a list that didn't load leaves every service
 * out, so the rows say nothing rather than guess
 */
export function listedRowSyncFacts(
  summaries: ReadonlyArray<ConnectionSummary> | null,
  plex: WebhookStatus | null,
): RowSyncFacts {
  if (!summaries) {
    return rowSyncFacts({}, plex);
  }
  const linked = new Map(summaries.map((one) => [one.service, one]));
  const statuses: ServiceStatuses = Object.fromEntries(
    CONNECTION_SERVICES.map((id) => [
      id,
      factsOf(linked.get(id)) ?? NOT_LINKED,
    ]),
  );
  return rowSyncFacts(statuses, plex);
}

const NOT_LINKED = {
  connected: false,
  lastSyncedAt: null,
  profileName: null,
  status: null,
  sync: null,
} as const;
