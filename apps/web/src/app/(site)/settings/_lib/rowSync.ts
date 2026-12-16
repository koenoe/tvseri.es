import {
  type ConnectionService,
  isManualSync,
  type WebhookStatus,
} from '@tvseri.es/schemas';
import type { ServiceStatuses } from '@/lib/connections/connectedAppsLine';
import { STATUS_TEXT } from '@/lib/connections/plexCopy';
import { type PlexState, plexStateOf } from '@/lib/connections/plexState';
import { serviceStateFrom } from '@/lib/connections/serviceState';
import { connectedService } from '@/lib/connections/services';
import { syncStopped } from '@/lib/connections/syncState';

/**
 * How a sync line reads: `problem` in the warning red (the cards' warning
 * pills), `syncing` with the brand dot, `waiting` with the dashed ring,
 * `paused` with the stop square, `quiet` with the plain ring (it syncs, but
 * there's nothing to see here)
 */
export type RowSyncTone =
  | 'paused'
  | 'problem'
  | 'quiet'
  | 'syncing'
  | 'waiting';

/**
 * What a row can link to in Connected apps: a service that can sync, or the
 * media server (TMDB's Plex row). Plex stays removable: the server sending
 * scrobbles doesn't mean the member uses Plex's own catalogue.
 */
export type RowSyncKey = ConnectionService | 'plex';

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

export type RowSyncFacts = Readonly<Partial<Record<RowSyncKey, RowSyncFact>>>;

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

const PLEX_TONE: Readonly<Record<Exclude<PlexState, 'none'>, RowSyncTone>> = {
  broken: 'problem',
  on: 'syncing',
  paused: 'paused',
  wait: 'waiting',
};

/** The Plex card's state in the card's own words ("Receiving · last scrobble today") */
const plexFact = (status: WebhookStatus): RowSyncFact => {
  const state = plexStateOf(status);
  if (state === 'none') {
    return { linked: false };
  }
  const fact = {
    linked: true,
    tone: PLEX_TONE[state],
    words: STATUS_TEXT[state],
  } as const;
  return state === 'on' && status.connected && status.lastReceivedAt !== null
    ? { ...fact, at: status.lastReceivedAt }
    : fact;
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
