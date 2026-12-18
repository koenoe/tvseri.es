import type {
  ConnectionService,
  ConnectionStatus,
  WebhookStatus,
} from '@tvseri.es/schemas';

import type { AppBrand } from './services';
import { isSyncing } from './syncState';

/** A linked service's facts: a summary's or a status's */
export type WalletFacts = Pick<
  ConnectionStatus,
  'lastSyncedAt' | 'linkedAt' | 'sync'
>;

/** A linked Plex's: when its URL was made, and its last scrobble */
export type WalletPlexFacts = Pick<
  Extract<WebhookStatus, { connected: true }>,
  'createdAt' | 'lastReceivedAt'
>;

type Pass = Readonly<{ activity: number; id: AppBrand }>;

/** A run under way is the newest activity; else the newest of its times */
const passOf = (id: ConnectionService, facts: WalletFacts): Pass => ({
  activity:
    facts.sync && isSyncing(facts.sync)
      ? Number.POSITIVE_INFINITY
      : Math.max(facts.lastSyncedAt ?? 0, facts.linkedAt ?? 0),
  id,
});

const plexPassOf = (plex: WalletPlexFacts): Pass => ({
  activity: Math.max(plex.lastReceivedAt ?? 0, Date.parse(plex.createdAt) || 0),
  id: 'plex',
});

/**
 * The stack (`passes-spec` §1.2), one rule for the app's answers and the
 * web: the linked passes in the order given, the member's own as Streaming
 * services has it (owner, 1 and 18 Dec: one order for both pages), Plex, which
 * isn't a streaming service, after them; and the one in front, the newest
 * activity (a run under way, else a last sync, a last scrobble or the link
 * itself).
 */
export function walletOf(
  services: ReadonlyArray<readonly [ConnectionService, WalletFacts]>,
  /** Plex while linked; null while not, or unread */
  plex: WalletPlexFacts | null,
): Readonly<{ front: AppBrand | null; order: ReadonlyArray<AppBrand> }> {
  const order = services.map(([id, facts]) => passOf(id, facts));
  if (plex) {
    order.push(plexPassOf(plex));
  }
  let front: Pass | null = null;
  for (const pass of order) {
    if (front === null || pass.activity > front.activity) {
      front = pass;
    }
  }
  return { front: front?.id ?? null, order: order.map(({ id }) => id) };
}
