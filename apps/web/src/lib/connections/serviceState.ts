import {
  type AppConnectionCard,
  type ConnectionStatus,
  type ConnectionSummary,
  isManualSync,
} from '@tvseri.es/schemas';
import type { ExtensionCheck } from '@/lib/extension/extension';
import { type AppState, passDot } from './appState';
import type { ConnectedService } from './services/types';
import { isSyncing, syncStopped } from './syncState';

/**
 * A linked service's facts, from its summary in the API's one list of the
 * viewer's links (`GET /me/connections`, as the native app's answers read
 * them all at once); none when it isn't linked
 */
export const factsOf = (summary: ConnectionSummary | undefined) =>
  summary
    ? {
        connected: true,
        lastSyncedAt: summary.lastSyncedAt,
        profileName: summary.profileName,
        status: summary.status,
        sync: summary.sync,
        total: summary.total ?? null,
      }
    : null;

/**
 * Plex's states plus `pairing` (a link code waits for the extension),
 * `checking` (is the extension here?), `unavailable` (it can't run; only
 * before linking, since a link syncs on the server from any browser) and
 * `signed-out` (the service refused the stored session). A link stays
 * `wait` until its first sync.
 */
export type ServiceState =
  | Extract<AppState, 'none' | 'on' | 'wait' | 'unavailable'>
  | 'checking'
  | 'pairing'
  | 'signed-out';

/** What the state reads of a status: the link, the service's answer, the first sync */
type LinkFacts = Readonly<
  Pick<ConnectionStatus, 'connected' | 'lastSyncedAt' | 'status'>
>;

export function serviceStateFrom(
  status: LinkFacts | null,
  pairing: boolean,
  extension: ExtensionCheck,
): ServiceState {
  if (pairing) {
    return 'pairing';
  }
  if (status?.connected) {
    if (status.status === 'signed-out') {
      return 'signed-out';
    }
    return status.lastSyncedAt === null ? 'wait' : 'on';
  }
  if (extension === 'checking') {
    return 'checking';
  }
  return extension === 'unsupported' ? 'unavailable' : 'none';
}

const LOOK: Readonly<Record<ServiceState, AppState>> = {
  checking: 'none',
  none: 'none',
  on: 'on',
  pairing: 'wait',
  // nothing can arrive until it's linked again, as with Plex's refused URL
  'signed-out': 'broken',
  unavailable: 'unavailable',
  wait: 'wait',
};

export const serviceLook = (state: ServiceState): AppState => LOOK[state];

/**
 * The status line under the service's name; `on` ends with the last sync's
 * moment. `checking` has no words: the line is a placeholder until the
 * browser is known. A manual-sync service syncs only at Sync now, so its
 * line says when it last synced, never that it's syncing.
 */
export function serviceStatusText(
  service: ConnectedService,
  state: ServiceState,
  profile: string | null,
  /** The last run stopped (`syncStopped`): said first, as the pill says it */
  stopped = false,
): string {
  const named = (text: string) => (profile ? `${text} · ${profile}` : text);
  switch (state) {
    case 'checking':
      return '';
    case 'none':
      return 'Not connected';
    case 'unavailable':
      return 'Not available in this browser';
    case 'pairing':
      return 'Waiting for the extension';
    case 'signed-out':
      return service.copy.signedOutStatus;
    case 'wait':
      if (stopped) {
        return 'Sync stopped · never synced in full';
      }
      return named(
        isManualSync(service.id)
          ? 'Never synced'
          : 'Waiting for the first sync',
      );
    case 'on':
      if (stopped) {
        return 'Sync stopped · last full sync ';
      }
      if (isManualSync(service.id)) {
        return profile ? `${profile} · last synced ` : 'Last synced ';
      }
      return `${named('Syncing')} · last sync `;
  }
}

/**
 * A row's status line in Your services, the web's and the app's: a
 * first sync under way says so, and a steady link leads with its last sync,
 * the profile after the moment (`at`, worded by the client). Otherwise the
 * card's words (`serviceStatusText`), the moment only while on.
 */
export function passStatusLine(
  service: ConnectedService,
  state: ServiceState,
  {
    firstRunning,
    lastSyncedAt,
    profile,
    stopped,
  }: Readonly<{
    /** A first sync is under way */
    firstRunning: boolean;
    lastSyncedAt: number | null;
    profile: string | null;
    stopped: boolean;
  }>,
): Readonly<{ after: string | null; at: number | null; text: string }> {
  if (firstRunning) {
    return {
      after: null,
      at: null,
      text: `Syncing your ${service.name} history now…`,
    };
  }
  const at = state === 'on' ? lastSyncedAt : null;
  if (state === 'on' && !stopped && !isManualSync(service.id)) {
    return { after: profile && ` · ${profile}`, at, text: 'Last sync ' };
  }
  return {
    after: null,
    at,
    text: serviceStatusText(service, state, profile, stopped),
  };
}

/** A linked service's facts, as its status line reads them */
export type StatusFacts = Readonly<
  Pick<
    ConnectionStatus,
    'connected' | 'lastSyncedAt' | 'profileName' | 'status' | 'sync'
  >
>;

/** Where a service stands once the browser is out of it: no code pending, no extension to wait for */
export const passStateOf = (
  facts: StatusFacts | null,
): AppConnectionCard['state'] => {
  const state = serviceStateFrom(facts, false, 'present');
  return state === 'signed-out' || state === 'on' || state === 'wait'
    ? state
    : 'none';
};

/** A row's status in Your services: a head's, and the words after its moment */
export type RowStatus = AppConnectionCard['status'] &
  Readonly<{
    /** " · Robin"; null for none */
    after: string | null;
  }>;

/**
 * A service's status on its row in Your services: the words, the moment,
 * and the dot by `passDot`'s one rule. Its pass's own head words it in
 * fewer (`serviceHeadOf`)
 */
export function serviceStatusOf(
  service: ConnectedService,
  facts: StatusFacts | null,
): RowStatus {
  const state = passStateOf(facts);
  const sync = facts?.sync ?? null;
  const stopped = syncStopped(sync);
  return {
    ...passStatusLine(service, state, {
      firstRunning: state === 'wait' && isSyncing(sync),
      lastSyncedAt: facts?.lastSyncedAt ?? null,
      profile: facts?.profileName ?? null,
      stopped,
    }),
    dot: passDot(serviceLook(state), {
      need: state === 'signed-out',
      running: isSyncing(sync),
    }),
  };
}
