import 'server-only';

import type {
  AppSettingsService,
  AppSettingsServices,
  User,
  WatchProvider,
} from '@tvseri.es/schemas';
import {
  connectionServiceOf,
  countryInSentence,
  regionName,
} from '@tvseri.es/utils';
import { listCountries } from '@/lib/countries';
import { phoneRegion, resolveRegionFromParam } from '@/lib/geo';
import { regionLine } from '@/lib/watchProviders/region';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
import { streamingServices } from '@/lib/watchProviders/streamingServices';

/** Field by field: the contract only ever grows by choice */
export const toService = (provider: WatchProvider): AppSettingsService => ({
  connection: connectionServiceOf(provider),
  id: provider.id,
  logo: provider.logo,
  name: provider.name,
});

/** The same names for every member: worked out once per instance */
let countryList: AppSettingsServices['countries'] | null = null;

const countries = (): AppSettingsServices['countries'] => {
  countryList ??= listCountries(regionName).map(({ code, name }) => ({
    code,
    name,
  }));
  return countryList;
};

/**
 * Settings' Streaming services as the web's section reads them
 * (`StreamingServicesSection`): the saved country, else where the phone is
 * (`regionParam`, its `?region=`), picks the region; the region picks the
 * services (stores and aggregators left out); the member's own come from
 * their account. A region list that can't be read fails the answer, as it
 * fails the web's section.
 */
export async function servicesAnswer(
  user: User,
  regionParam: string | null,
): Promise<AppSettingsServices> {
  const code = resolveRegionFromParam(user, regionParam);
  const name = regionName(code);
  const providers = streamingServices(await loadRegionProviders(code));
  return {
    countries: countries(),
    providers: providers.map(toService),
    region: {
      code,
      inSentence: countryInSentence(name),
      line: regionLine(code, phoneRegion(regionParam)),
      name,
    },
    selected: (user.watchProviders ?? []).map(toService),
  };
}
