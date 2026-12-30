import 'server-only';

import type { AppHomeMe, ConnectionSummary, User } from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, generateTmdbImageUrl } from '@tvseri.es/utils';

import { loadSyncStrip } from '@/lib/home/loadSyncStrip';
import type { WordsPart } from '@/lib/home/syncNoteWords';

type AppSyncStrip = NonNullable<AppHomeMe['syncStrip']>;

const partOf = (part: WordsPart): AppSyncStrip['title'][number] => ({
  at: null,
  ...part,
});

/** Home's first-sync strip (`loadSyncStrip`, the web's too), in the app's answer */
export async function loadAppSyncStrip(
  accessToken: string,
  connections: ReadonlyArray<ConnectionSummary>,
  user: Readonly<Pick<User, 'firstSyncClosedAt' | 'watchProviders'>>,
  now: number,
): Promise<AppSyncStrip | null> {
  const strip = await loadSyncStrip(accessToken, connections, user, now);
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
