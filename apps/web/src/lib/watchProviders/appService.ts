import type { AppSettingsService, WatchProvider } from '@tvseri.es/schemas';
import { pickedServiceOf } from '@tvseri.es/utils';

import { serviceName } from './serviceName';

/**
 * A service as the app's answers name it: by the name the web shows
 * (`serviceName`: "Prime Video", not TMDB's "Amazon Prime Video"; a plan
 * by its own, "Netflix Standard with Ads"), so a service reads the same in
 * both apps. Field by field: the contract only ever grows by choice
 */
export const toService = (provider: WatchProvider): AppSettingsService => ({
  connection: pickedServiceOf(provider),
  id: provider.id,
  logo: provider.logo,
  name: serviceName(provider),
});

/**
 * A member's saved service as TMDB lists it now, by id: the name and logo
 * the region's list shows (a save from before a rename keeps the old name,
 * "Apple TV+"), else the saved one when the list doesn't hold it
 */
export const currentService = (
  saved: WatchProvider,
  listed: ReadonlyArray<WatchProvider>,
): WatchProvider => listed.find(({ id }) => id === saved.id) ?? saved;
