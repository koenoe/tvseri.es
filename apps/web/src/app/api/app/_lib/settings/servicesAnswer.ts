import 'server-only';

import type { AppSettingsServices, User } from '@tvseri.es/schemas';
import { countryInSentence, regionName } from '@tvseri.es/utils';
import { listCountries } from '@/lib/countries';
import { phoneRegion, resolveRegionFromParam } from '@/lib/geo';
import { currentService, toService } from '@/lib/watchProviders/appService';
import { regionSource, regionSourceLine } from '@/lib/watchProviders/region';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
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

/**
 * Settings' Streaming services as the web's section reads them
 * (`StreamingServicesSection`): the saved country, else where the phone is
 * (`regionParam`, its `?region=`), picks the region; the region picks the
 * services (stores and aggregators left out); the member's own come from
 * their account, each named and drawn as that list has it now
 * (`currentService`), so a service reads the same in both. A region list that can't be read fails the answer, as it
 * fails the web's section.
 */
export async function servicesAnswer(
  user: User,
  regionParam: string | null,
): Promise<AppSettingsServices> {
  const code = resolveRegionFromParam(user, regionParam);
  const name = regionName(code);
  const detected = phoneRegion(regionParam);
  const providers = streamingServices(await loadRegionProviders(code));
  return {
    countries: countries(),
    providers: providers.map(toService),
    region: {
      chosen: regionSource(code, detected) === 'chosen',
      code,
      inSentence: countryInSentence(name),
      line: regionSourceLine(code, detected),
      name,
    },
    selected: (user.watchProviders ?? []).map((saved) =>
      toService(currentService(saved, providers)),
    ),
  };
}
