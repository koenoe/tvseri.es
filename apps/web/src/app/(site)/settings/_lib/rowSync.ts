import { type ConnectionService, isManualSync } from '@tvseri.es/schemas';

import type { ServiceStatuses } from './connectedAppsLine';
import { serviceStateFrom } from './serviceState';
import { syncStopped } from './serviceSync';
import { connectedService } from './services';

/**
 * How a sync line reads: `problem` in the warning red (the cards' warning
 * pills), `syncing` with the brand dot, `waiting` with the dashed ring,
 * `quiet` with the plain ring (it syncs, but there's nothing to see here)
 */
export type RowSyncTone = 'problem' | 'quiet' | 'syncing' | 'waiting';

/**
 * A connectable service's line in Your services, read on the server from the
 * statuses Connected apps' cards read (small, so it crosses to the client
 * whole): linked, with its words (`at`: a moment the browser adds after
 * them, in its own zone), or not linked yet
 */
export type RowSyncFact =
  | Readonly<{ linked: false }>
  | Readonly<{
      /** Words after the moment */
      after?: string;
      at?: number;
      linked: true;
      tone: RowSyncTone;
      words: string;
    }>;

export type RowSyncFacts = Readonly<
  Partial<Record<ConnectionService, RowSyncFact>>
>;

/**
 * The key words first, in the cards' own phone wording, so a phone's one
 * line keeps them: a sign-out as the card's status line says it, a run that
 * stopped as its pill does (the card says why when opened)
 */
const linkedFact = (
  service: ConnectionService,
  status: NonNullable<ServiceStatuses[ConnectionService]>,
): RowSyncFact => {
  const state = serviceStateFrom(status, false, 'present');
  if (state === 'signed-out') {
    return {
      linked: true,
      tone: 'problem',
      words: connectedService(service).copy.signedOutStatus,
    };
  }
  if (syncStopped(status.sync)) {
    return { linked: true, tone: 'problem', words: 'Sync stopped' };
  }
  // A manual-sync service syncs only at Sync now: never Syncing, and an old
  // date is normal, not a problem
  if (isManualSync(service)) {
    // The date first: on a phone's one line it's the part that matters
    return status.lastSyncedAt === null
      ? { linked: true, tone: 'quiet', words: 'Never synced · manual sync' }
      : {
          after: ' · manual sync',
          at: status.lastSyncedAt,
          linked: true,
          tone: 'quiet',
          words: 'Synced ',
        };
  }
  if (state === 'wait') {
    return { linked: true, tone: 'waiting', words: 'First sync to start' };
  }
  const { profileName } = status;
  return {
    linked: true,
    tone: 'syncing',
    words: profileName ? `Syncing · ${profileName}` : 'Syncing',
  };
};

/**
 * Each connectable service's line, from the same statuses the cards read. A
 * status that didn't load is left out: the row then says nothing rather
 * than guess.
 */
export function rowSyncFacts(statuses: ServiceStatuses): RowSyncFacts {
  const facts: Partial<Record<ConnectionService, RowSyncFact>> = {};
  for (const [service, status] of Object.entries(statuses) as Array<
    [ConnectionService, ServiceStatuses[ConnectionService]]
  >) {
    if (status) {
      facts[service] = status.connected
        ? linkedFact(service, status)
        : { linked: false };
    }
  }
  return facts;
}

/**
 * A linked service's line where it stands: one Where to watch can't show in
 * the region (BBC iPlayer in the Netherlands) still syncs, and says why it
 * shows nothing after its state (`tail`, after the moment); a problem keeps
 * its own words, as that's what to act on. `place`: the country as a
 * sentence says it ("the Netherlands").
 */
export function rowSyncLine(
  fact: Extract<RowSyncFact, Readonly<{ linked: true }>>,
  inRegion: boolean,
  place: string,
): Readonly<{ at?: number; tail: string; tone: RowSyncTone; words: string }> {
  const { after = '', at, tone, words } = fact;
  const kept = at === undefined ? { tone, words } : { at, tone, words };
  if (inRegion || tone === 'problem') {
    return { ...kept, tail: after };
  }
  return {
    ...kept,
    tail: `${after} · not on Where to watch in ${place}`,
    tone: 'quiet',
  };
}
