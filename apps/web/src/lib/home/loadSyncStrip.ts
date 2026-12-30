import 'server-only';

import type {
  AppBrandColours,
  ConnectionSummary,
  User,
} from '@tvseri.es/schemas';

import { loadConnectionStatusOrNull } from '@/lib/connections/loadStatuses';
import { appService } from '@/lib/connections/services/app';
import { passColours } from '@/lib/connections/services/lit';
import { type BroughtInTile, loadSeriesTiles } from '@/lib/welcome/broughtIn';

import { planSyncStrip, type SyncStripPlan, syncStripParts } from './syncStrip';

/**
 * Home's first-sync strip as both Homes draw it (the web's and the app's
 * answer): the plan and its words, the series the run brought in so far
 * and the pass's colours. Its service's status is read only while a strip
 * shows; one that doesn't answer leaves the strip without posters.
 */
export type HomeSyncStrip = Readonly<{
  colours: AppBrandColours;
  parts: ReturnType<typeof syncStripParts>;
  plan: SyncStripPlan;
  posters: ReadonlyArray<BroughtInTile>;
  /** The run as the summary has it: the web's poll compares the next answer with it */
  sync: ConnectionSummary['sync'];
}>;

export async function loadSyncStrip(
  accessToken: string,
  connections: ReadonlyArray<ConnectionSummary>,
  user: Readonly<Pick<User, 'firstSyncClosedAt' | 'watchProviders'>>,
  now: number,
): Promise<HomeSyncStrip | null> {
  const plan = planSyncStrip({
    closedAt: user.firstSyncClosedAt,
    connections,
    now,
    providers: user.watchProviders,
  });
  if (!plan) {
    return null;
  }
  const status = await loadConnectionStatusOrNull(accessToken, plan.service);
  const posters = status?.connected ? await loadSeriesTiles(status.recent) : [];
  return {
    colours: passColours(appService(plan.service).colours),
    parts: syncStripParts(plan),
    plan,
    posters,
    sync:
      connections.find(({ service }) => service === plan.service)?.sync ?? null,
  };
}
