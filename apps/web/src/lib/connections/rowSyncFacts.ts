import 'server-only';

import {
  type AppConnectionCard,
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionSummary,
  type WebhookStatus,
} from '@tvseri.es/schemas';
import type { PassDot } from '@/lib/connections/appState';
import type { ServiceStatuses } from '@/lib/connections/connectedAppsLine';
import { plexStatusOf } from '@/lib/connections/plexPassView';
import { plexStateOf } from '@/lib/connections/plexState';
import type { RowSyncKey } from '@/lib/connections/rowSync';
import {
  factsOf,
  type StatusFacts,
  serviceStatusOf,
} from '@/lib/connections/serviceState';
import { connectedService } from '@/lib/connections/services';
import { syncStopped } from '@/lib/connections/syncState';

/**
 * A connectable service's line in Your services, read on the server from the
 * statuses Connected apps' passes read (small, so it crosses to the client
 * whole): linked, with its pass's status (the dot, the words, `at` worded by
 * the browser in its own zone, then `after`), or not linked yet. `problem`:
 * something for the member to fix (signed out, a run that stopped, a refused
 * URL), the line in the warning red
 */
type RowSyncFact =
  | Readonly<{ linked: false }>
  | Readonly<{
      after: string;
      at: number | null;
      dot: PassDot;
      linked: true;
      problem: boolean;
      text: string;
    }>;

export type RowSyncFacts = Readonly<Partial<Record<RowSyncKey, RowSyncFact>>>;

type LinkedFact = Extract<RowSyncFact, Readonly<{ linked: true }>>;

/**
 * A linked service's line where it stands: one Where to watch can't show in
 * the region (BBC iPlayer in the Netherlands) still syncs, and says why it
 * shows nothing after its words (`tail`, after the moment); a problem keeps
 * its own words, as that's what to act on. `place`: the country as a
 * sentence says it ("the Netherlands").
 */
export function rowSyncLine(
  { after, at, dot, problem, text }: LinkedFact,
  inRegion: boolean,
  place: string,
): Readonly<{
  at: number | null;
  dot: PassDot;
  problem: boolean;
  tail: string;
  text: string;
}> {
  const tail =
    inRegion || problem
      ? after
      : `${after} · not on Where to watch in ${place}`;
  return { at, dot, problem, tail, text };
}

const linkedFact = (
  { after, at, dot, text }: AppConnectionCard['status'],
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
    plexStatusOf(state, status.connected ? status.lastReceivedAt : null),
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
