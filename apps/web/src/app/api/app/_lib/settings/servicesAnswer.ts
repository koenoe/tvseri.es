import 'server-only';

import {
  type AppSettingsServices,
  ConnectionSummaryListSchema,
  type User,
  type WatchProvider,
} from '@tvseri.es/schemas';
import { countryInSentence, regionName } from '@tvseri.es/utils';
import { apiFetch } from '@/lib/api/client';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import {
  listedRowSyncFacts,
  ROW_SYNC_DOT,
  ROW_SYNC_WORDS,
  type RowSyncFacts,
  type RowSyncKey,
  regionShowsRow,
  rowSyncKeyOf,
  rowSyncLine,
  SYNCED_NOTE,
} from '@/lib/connections/rowSync';
import { appService, PLEX_APP_COLOURS } from '@/lib/connections/services/app';
import { listCountries } from '@/lib/countries';
import { phoneRegion, resolveRegionFromParam } from '@/lib/geo';
import { currentService, toService } from '@/lib/watchProviders/appService';
import { regionSource, regionSourceLine } from '@/lib/watchProviders/region';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
import { serviceName } from '@/lib/watchProviders/serviceName';
import { streamingServices } from '@/lib/watchProviders/streamingServices';

/** The same names for every member: worked out once per instance */
let countryList: AppSettingsServices['countries'] | null = null;

const countries = (): AppSettingsServices['countries'] => {
  countryList ??= listCountries(regionName).map(({ code, name }) => ({
    code,
    name,
  }));
  return countryList;
};

type SyncRow = AppSettingsServices['syncRows'][number];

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
  const { at, tail, tone, words } = rowSyncLine(fact, inRegion(key), place);
  return {
    ...row,
    connect: null,
    line: {
      brand: brandOf(key),
      danger: tone === 'problem',
      dot: ROW_SYNC_DOT[tone],
      moment: at === undefined ? null : { at, prefix: '', style: 'day' },
      tail,
      text: words,
    },
    manage: ROW_SYNC_WORDS.manage(serviceName(provider)),
    removable: key === 'plex',
  };
}

/** Every listed service's row once: the member's, then the region's */
const syncRows = (
  listed: ReadonlyArray<WatchProvider>,
  facts: RowSyncFacts,
  inRegion: (key: RowSyncKey) => boolean,
  place: string,
): SyncRow[] => {
  const seen = new Set<number>();
  return listed.flatMap((provider) => {
    if (seen.has(provider.id)) {
      return [];
    }
    seen.add(provider.id);
    const row = syncRow(provider, facts, inRegion, place);
    return row ? [row] : [];
  });
};

/**
 * The viewer's links in one read, never one per service, and Plex's status.
 * Either failing only leaves its rows plain: the page never fails for them.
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
 * Settings' Streaming services as the web's section reads them
 * (`StreamingServicesSection`): the saved country, else where the phone is
 * (`regionParam`, its `?region=`), picks the region; the region picks the
 * services (stores and aggregators left out); the member's own come from
 * their account, each named and drawn as that list has it now
 * (`currentService`), so a service reads the same in both. A region list
 * that can't be read fails the answer, as it fails the web's section.
 * Each row that can sync carries its line and actions (`syncRows`), read
 * beside the region's list.
 */
export async function servicesAnswer(
  user: User,
  regionParam: string | null,
  accessToken: string,
): Promise<AppSettingsServices> {
  const code = resolveRegionFromParam(user, regionParam);
  const name = regionName(code);
  const detected = phoneRegion(regionParam);
  const [regionProviders, facts] = await Promise.all([
    loadRegionProviders(code),
    loadSyncFacts(accessToken),
  ]);
  const providers = streamingServices(regionProviders);
  const selected = (user.watchProviders ?? []).map((saved) =>
    currentService(saved, providers),
  );
  const inSentence = countryInSentence(name);
  return {
    countries: countries(),
    providers: providers.map(toService),
    region: {
      chosen: regionSource(code, detected) === 'chosen',
      code,
      inSentence,
      line: regionSourceLine(code, detected),
      name,
    },
    selected: selected.map(toService),
    syncNote: { lead: SYNCED_NOTE.lead, link: SYNCED_NOTE.link },
    syncRows: syncRows(
      [...selected, ...providers],
      facts,
      regionShowsRow(providers),
      inSentence,
    ),
  };
}
