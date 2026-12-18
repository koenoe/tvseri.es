import 'server-only';

import {
  type AppSettingsServicesSync,
  ConnectionSummaryListSchema,
  type User,
  type WatchProvider,
} from '@tvseri.es/schemas';
import { countryInSentence, regionName } from '@tvseri.es/utils';
import { apiFetch } from '@/lib/api/client';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import {
  ROW_SYNC_WORDS,
  type RowSyncKey,
  regionShowsRow,
  rowSyncKeyOf,
  SYNCED_NOTE,
} from '@/lib/connections/rowSync';
import {
  listedRowSyncFacts,
  type RowSyncFacts,
  rowSyncLine,
} from '@/lib/connections/rowSyncFacts';
import { appService } from '@/lib/connections/services/app';
import { PLEX_APP_COLOURS } from '@/lib/connections/services/plexColours';
import { resolveRegionFromParam } from '@/lib/geo';
import { currentService } from '@/lib/watchProviders/appService';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
import { serviceName } from '@/lib/watchProviders/serviceName';
import { streamingServices } from '@/lib/watchProviders/streamingServices';

type SyncRow = AppSettingsServicesSync['rows'][number];

const brandOf = (key: RowSyncKey): string =>
  key === 'plex' ? PLEX_APP_COLOURS.brand : appService(key).colours.brand;

/**
 * A row's line and actions, as the web's (`RowSync`): linked, its state and
 * ↗ to its card (Plex's row keeps ×: the server sending scrobbles doesn't
 * mean the member uses Plex's catalogue); not linked, Connect to sync
 * beside ×; a status that didn't load, nothing (a plain row)
 */
function syncRow(
  provider: WatchProvider,
  facts: RowSyncFacts,
  inRegion: (key: RowSyncKey) => boolean,
  place: string,
): SyncRow | null {
  const key = rowSyncKeyOf(provider);
  const fact = key && facts[key];
  if (!key || !fact) {
    return null;
  }
  const row = { card: key, id: provider.id };
  if (!fact.linked) {
    return {
      ...row,
      connect: ROW_SYNC_WORDS.connect,
      line: null,
      manage: null,
      removable: true,
    };
  }
  const { at, dot, problem, tail, text } = rowSyncLine(
    fact,
    inRegion(key),
    place,
  );
  return {
    ...row,
    connect: null,
    line: {
      brand: brandOf(key),
      danger: problem,
      dot,
      moment: at === null ? null : { at, prefix: '', style: 'day' },
      tail,
      text,
    },
    manage: ROW_SYNC_WORDS.manage(serviceName(provider)),
    removable: key === 'plex',
  };
}

/**
 * The viewer's links in one read, never one per service, and Plex's status.
 * Either failing only leaves its rows plain: the answer never fails for them.
 */
const loadSyncFacts = async (accessToken: string): Promise<RowSyncFacts> => {
  const [summaries, plex] = await Promise.all([
    apiFetch('/me/connections', {
      accessToken,
      schema: ConnectionSummaryListSchema,
    }).then(
      ({ connections }) => connections,
      () => null,
    ),
    loadPlexStatus(accessToken),
  ]);
  return listedRowSyncFacts(summaries, plex);
};

/**
 * Your services' rows that can sync, as the web's (`RowSync`), apart from
 * the services answer: only Settings' Streaming services draws them, so
 * the welcome's step never waits on the viewer's links. Every service the
 * services answer lists for the same region (the member's and the
 * region's, so one just added has its row), each once; and the note under
 * the list.
 */
export async function servicesSyncAnswer(
  user: User,
  regionParam: string | null,
  accessToken: string,
): Promise<AppSettingsServicesSync> {
  const code = resolveRegionFromParam(user, regionParam);
  const [regionProviders, facts] = await Promise.all([
    loadRegionProviders(code),
    loadSyncFacts(accessToken),
  ]);
  const providers = streamingServices(regionProviders);
  const listed = [
    ...(user.watchProviders ?? []).map((saved) =>
      currentService(saved, providers),
    ),
    ...providers,
  ];
  const inRegion = regionShowsRow(providers);
  const place = countryInSentence(regionName(code));
  const seen = new Set<number>();
  const rows = listed.flatMap((provider) => {
    if (seen.has(provider.id)) {
      return [];
    }
    seen.add(provider.id);
    const row = syncRow(provider, facts, inRegion, place);
    return row ? [row] : [];
  });
  return { note: { lead: SYNCED_NOTE.lead, link: SYNCED_NOTE.link }, rows };
}
