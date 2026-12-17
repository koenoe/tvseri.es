import {
  type ConnectionStatus,
  type ConnectionSummary,
  isManualSync,
} from '@tvseri.es/schemas';
import type { ExtensionCheck } from '@/lib/extension/extension';
import type { AppState } from './appState';
import type { ConnectedService } from './services/types';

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
 * A pass's status line (`passes-spec` §4.1), the web's and the app's: a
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
