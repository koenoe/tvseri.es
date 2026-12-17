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

type Pass = Readonly<{ activity: number; id: AppBrand; linkedAt: number }>;

/** A run under way is the newest activity; else the newest of its times */
const passOf = (id: ConnectionService, facts: WalletFacts): Pass => {
  const linkedAt = facts.linkedAt ?? 0;
  return {
    activity:
      facts.sync && isSyncing(facts.sync)
        ? Number.POSITIVE_INFINITY
        : Math.max(facts.lastSyncedAt ?? 0, linkedAt),
    id,
    linkedAt,
  };
};

const plexPassOf = (plex: WalletPlexFacts): Pass => {
  const linkedAt = Date.parse(plex.createdAt) || 0;
  return {
    activity: Math.max(plex.lastReceivedAt ?? 0, linkedAt),
    id: 'plex',
    linkedAt,
  };
};

/**
 * The stack (`passes-spec` §1.2), one rule for the app's answers and the
 * web: the linked passes, Plex included, in the order they were connected
 * (as given where that time isn't known), and the one in front, the newest
 * activity (a run under way, else a last sync, a last scrobble or the link
 * itself). Never the cards' own order, which Streaming services shares.
 */
export function walletOf(
  services: ReadonlyArray<readonly [ConnectionService, WalletFacts]>,
  /** Plex while linked; null while not, or unread */
  plex: WalletPlexFacts | null,
): Readonly<{ front: AppBrand | null; order: ReadonlyArray<AppBrand> }> {
  const passes = services.map(([id, facts]) => passOf(id, facts));
  if (plex) {
    passes.push(plexPassOf(plex));
  }
  // Stable: links of the same (or no known) time keep the given order
  const order = [...passes].sort((a, b) => a.linkedAt - b.linkedAt);
  let front: Pass | null = null;
  for (const pass of order) {
    if (front === null || pass.activity > front.activity) {
      front = pass;
    }
  }
  return { front: front?.id ?? null, order: order.map(({ id }) => id) };
}
