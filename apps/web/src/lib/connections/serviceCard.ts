import {
  type ConnectionService,
  type ConnectionStatus,
  canSyncNow,
  type RecentScrobble,
} from '@tvseri.es/schemas';
import {
  type BrowserFacts,
  type BrowserSupport,
  browserSupport,
} from '@/lib/extension/browserSupport';
import { isLive } from './appState';
import { serviceLook, serviceStateFrom } from './serviceState';

/**
 * What a service card's client panel draws: the status's scalars only.
 * The live activity (`recent`, `week`) is rendered on the server and never
 * crosses to the client as data.
 */
export type ServiceCardStatus = Readonly<
  Pick<
    ConnectionStatus,
    | 'connected'
    | 'lastSyncedAt'
    | 'latest'
    | 'linkedAt'
    | 'profileName'
    | 'resumeFrom'
    | 'status'
    | 'sync'
    | 'total'
    | 'unresolvedCount'
  >
>;

export type ServiceReviewPlan = Readonly<{
  /** The server's open entries */
  count: number;
  /** Entries the last sync couldn't keep (the list was full): told, never listed */
  overflow: number;
  /** Whether the first page is worth reading */
  readPage: boolean;
}>;

export type ServiceCardPlan = Readonly<{
  browser: BrowserSupport;
  /** The review list, when there is anything to say */
  review: ServiceReviewPlan | null;
  /** The live card's spotlight: the newest episode the sync wrote */
  spotlight: RecentScrobble | null;
  status: ServiceCardStatus;
  /**
   * Whether Sync now shows (canSyncNow: the first sync, an admin's, or any
   * of a manual-sync service's)
   */
  syncNow: boolean;
}>;

/** Key by key, so nothing else in the status is serialised to the client */
export const toCardStatus = (status: ConnectionStatus): ServiceCardStatus => ({
  connected: status.connected,
  lastSyncedAt: status.lastSyncedAt,
  latest: status.latest,
  linkedAt: status.linkedAt,
  profileName: status.profileName,
  resumeFrom: status.resumeFrom,
  status: status.status,
  sync: status.sync,
  total: status.total,
  unresolvedCount: status.unresolvedCount,
});

/**
 * Whether the card shows its live activity (the first sync landed). Linked
 * states don't depend on the extension: any answer will do.
 */
export const isLiveStatus = (
  status: Pick<ConnectionStatus, 'connected' | 'lastSyncedAt' | 'status'>,
): boolean => isLive(serviceLook(serviceStateFrom(status, false, 'present')));

/**
 * Whether a service has a review list to show: open entries, or ones the
 * last sync couldn't keep (told, never listed); the web's card and the
 * app's detail alike
 */
export const reviewPlanOf = (
  status: Pick<ConnectionStatus, 'connected' | 'sync' | 'unresolvedCount'>,
): ServiceReviewPlan | null => {
  const overflow = status.sync?.unresolvedOverflow ?? 0;
  const count = status.unresolvedCount;
  return status.connected && (count > 0 || overflow > 0)
    ? { count, overflow, readPage: count > 0 }
    : null;
};

/**
 * A service card's server decisions, pure so they're tested without the
 * async card. The spotlight is the newest synced episode, never the link's
 * newest entry (which may be a film).
 */
export function serviceCardPlan(
  service: ConnectionService,
  status: ConnectionStatus,
  role: string | undefined,
  facts: BrowserFacts,
): ServiceCardPlan {
  const live = isLiveStatus(status);
  return {
    browser: browserSupport(facts),
    review: reviewPlanOf(status),
    spotlight: live ? (status.recent[0] ?? null) : null,
    status: toCardStatus(status),
    syncNow: status.connected && canSyncNow(role, status.lastSyncedAt, service),
  };
}
