import 'server-only';

import type { AppHomeMe, ConnectionSummary } from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, generateTmdbImageUrl } from '@tvseri.es/utils';

import { loadConnectionStatusOrNull } from '@/lib/connections/loadStatuses';
import { appService } from '@/lib/connections/services/app';
import { passColours } from '@/lib/connections/services/lit';
import type { SyncNotePart } from '@/lib/home/syncNoteWords';
import { planSyncStrip, syncStripParts } from '@/lib/home/syncStrip';
import { loadSeriesTiles } from '@/lib/welcome/broughtIn';

type AppSyncStrip = NonNullable<AppHomeMe['syncStrip']>;

const partOf = (part: SyncNotePart): AppSyncStrip['title'][number] =>
  part.kind === 'clock'
    ? { at: part.at, kind: 'clock', text: '' }
    : { at: null, kind: part.kind, text: part.text };

/**
 * Home's first-sync strip for the app (`planSyncStrip`), with the series
 * the run brought in so far: its service's status is read only while a
 * strip shows. A status that doesn't answer leaves the strip without
 * posters.
 */
export async function loadSyncStrip(
  accessToken: string,
  connections: ReadonlyArray<ConnectionSummary>,
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  now: number,
): Promise<AppSyncStrip | null> {
  const plan = planSyncStrip({ connections, now, providers });
  if (!plan) {
    return null;
  }
  const status = await loadConnectionStatusOrNull(accessToken, plan.service);
  const posters = status?.connected ? await loadSeriesTiles(status.recent) : [];
  const { line, title } = syncStripParts(plan);
  return {
    colours: passColours(appService(plan.service).colours),
    count: plan.count,
    kind: plan.kind,
    line: line.map(partOf),
    logo: generateTmdbImageUrl(
      CONNECTION_PROVIDERS[plan.service].logoPath,
      'w154',
    ),
    posters: [...posters],
    running: plan.running,
    service: plan.service,
    title: title.map(partOf),
  };
}
