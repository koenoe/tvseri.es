import 'server-only';

import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionStatus,
  canSyncNow,
  isManualSync,
} from '@tvseri.es/schemas';

import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadConnectionStatusOrNull } from '@/lib/connections/loadStatuses';
import { plexCardPlan } from '@/lib/connections/plexCard';
import { toCardStatus } from '@/lib/connections/serviceCard';
import { webhookUrlPrefix } from '@/lib/connections/webhookUrl';
import getBaseUrl from '@/lib/getBaseUrl';
import { loadSeriesOrNull } from '@/lib/series/loaders';

import type {
  BroughtInTile,
  WelcomeConnection,
  WelcomeConnections,
} from '../_lib/types';

const MAX_BROUGHT_IN = 12;

/** Deduplicates synced `recent` episodes into newest-first unique series */
function recentSeriesFrom(
  statuses: Readonly<
    Partial<Record<ConnectionService, ConnectionStatus | null>>
  >,
): ReadonlyArray<Readonly<{ seriesId: number; title: string }>> {
  const entries = Object.values(statuses)
    .flatMap((status) => (status?.connected ? status.recent : []))
    .sort((a, b) => b.watchedAt - a.watchedAt);
  const seen = new Set<number>();
  const unique: Array<Readonly<{ seriesId: number; title: string }>> = [];
  for (const entry of entries) {
    if (seen.has(entry.seriesId)) {
      continue;
    }
    seen.add(entry.seriesId);
    unique.push({ seriesId: entry.seriesId, title: entry.title });
    if (unique.length >= MAX_BROUGHT_IN) {
      break;
    }
  }
  return unique;
}

/**
 * Loads the member's Plex status (every browser) plus syncable streaming
 * service statuses and recently brought-in series (desktop Chromium).
 * Manual-sync services (Disney+) stay out of Welcome, matching `serviceOrder`'s
 * `manual: false`.
 */
export async function loadWelcomeConnections(
  accessToken: string,
  role: string | undefined,
  options: Readonly<{ includeServices?: boolean }> = {},
): Promise<WelcomeConnections> {
  const includeServices = options.includeServices ?? true;
  const syncable = includeServices
    ? CONNECTION_SERVICES.filter((service) => !isManualSync(service))
    : [];
  const [plexStatus, entries] = await Promise.all([
    loadPlexStatus(accessToken),
    Promise.all(
      syncable.map(
        async (service) =>
          [
            service,
            await loadConnectionStatusOrNull(accessToken, service),
          ] as const,
      ),
    ),
  ]);
  const statuses: Partial<Record<ConnectionService, ConnectionStatus | null>> =
    Object.fromEntries(entries);
  const services: Partial<Record<ConnectionService, WelcomeConnection>> = {};
  for (const [service, loaded] of entries) {
    if (!loaded) {
      continue;
    }
    services[service] = {
      status: toCardStatus(loaded),
      syncNow:
        loaded.connected && canSyncNow(role, loaded.lastSyncedAt, service),
    };
  }
  const unique = recentSeriesFrom(statuses);
  const broughtIn = await Promise.all(
    unique.map(async ({ seriesId, title }): Promise<BroughtInTile> => {
      const series = await loadSeriesOrNull(seriesId);
      return {
        poster: series?.posterImage ?? null,
        seriesId,
        title: series?.title ?? title,
      };
    }),
  );
  return {
    broughtIn,
    plex: plexStatus ? plexCardPlan(plexStatus).panel : null,
    plexPrefix: webhookUrlPrefix(getBaseUrl(), 'plex'),
    services,
  };
}
