import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionSummary,
  isManualSync,
  type WebhookStatus,
} from '@tvseri.es/schemas';
import {
  connectionServiceOf,
  isPlexProvider,
  pickedServiceOf,
} from '@tvseri.es/utils';
import type { StatusDot } from '@/lib/connections/appState';
import type { ServiceStatuses } from '@/lib/connections/connectedAppsLine';
import { STATUS_TEXT } from '@/lib/connections/plexCopy';
import { type PlexState, plexStateOf } from '@/lib/connections/plexState';
import { factsOf, serviceStateFrom } from '@/lib/connections/serviceState';
import { SIGNED_OUT_STATUS } from '@/lib/connections/services/copy';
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
 * What a row links to in Connected apps: its service, or the media server for
 * TMDB's Plex. A plan of a service (Netflix with Ads) is its own pick: a
 * plain row, as the API lets a save remove it while the service syncs
 */
export const rowSyncKeyOf = (
  provider: Readonly<{ id: number; name: string }>,
): RowSyncKey | null => {
  const service = pickedServiceOf(provider);
  if (service) {
    return service;
  }
  return isPlexProvider(provider) ? 'plex' : null;
};

/**
 * Whether Where to watch can show a row's service in the region, from the
 * region's services: Netflix under its plan with ads too. Plex's row is the
 * member's own pick: it needs no region to show it
 */
export function regionShowsRow(
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
): (service: RowSyncKey) => boolean {
  const listed = new Set(providers.map(connectionServiceOf));
  return (service) => service === 'plex' || listed.has(service);
}

/** The line's mark for its tone: a problem says so in its words and colour */
export const ROW_SYNC_DOT: Readonly<Record<RowSyncTone, StatusDot>> = {
  paused: 'paused',
  problem: 'none',
  quiet: 'none',
  syncing: 'receiving',
  waiting: 'wait',
};

/** The row's actions, named for a screen reader and speech input alike */
export const ROW_SYNC_WORDS = {
  /** The plug's words, while the service isn't linked */
  connect: 'Connect to sync',
  /** ↗ to its card, while linked */
  manage: (name: string) => `Manage ${name} in Connected apps`,
} as const;

/**
 * The note under the list: why a connected service has no ×, said before
 * anyone looks for one; the last words link to Connected apps
 */
export const SYNCED_NOTE = {
  lead: 'Connected services stay in your list while they sync. To remove one, disconnect it in',
  link: 'connected apps',
} as const;

/** A list shows the note while any of its services can sync */
export const showsSyncedNote = (
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
): boolean => providers.some((provider) => pickedServiceOf(provider) !== null);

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
      words: SIGNED_OUT_STATUS,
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
