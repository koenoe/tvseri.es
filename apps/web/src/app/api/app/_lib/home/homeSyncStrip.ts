import 'server-only';

import type { AppHomeMe, ConnectionSummary } from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, generateTmdbImageUrl } from '@tvseri.es/utils';

import { loadSyncStrip } from '@/lib/home/loadSyncStrip';
import type { SyncNotePart } from '@/lib/home/syncNoteWords';

type AppSyncStrip = NonNullable<AppHomeMe['syncStrip']>;

const partOf = (part: SyncNotePart): AppSyncStrip['title'][number] =>
  part.kind === 'clock'
    ? { at: part.at, kind: 'clock', text: '' }
    : { at: null, kind: part.kind, text: part.text };

/** Home's first-sync strip (`loadSyncStrip`, the web's too), in the app's answer */
export async function loadAppSyncStrip(
  accessToken: string,
  connections: ReadonlyArray<ConnectionSummary>,
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  now: number,
): Promise<AppSyncStrip | null> {
  const strip = await loadSyncStrip(accessToken, connections, providers, now);
  if (!strip) {
    return null;
  }
  const { colours, parts, plan, posters } = strip;
  return {
    colours,
    count: plan.count,
    kind: plan.kind,
    line: parts.line.map(partOf),
    logo: generateTmdbImageUrl(
      CONNECTION_PROVIDERS[plan.service].logoPath,
      'w154',
    ),
    posters: [...posters],
    running: plan.running,
    service: plan.service,
    title: parts.title.map(partOf),
  };
}
