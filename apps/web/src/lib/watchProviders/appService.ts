import type { AppSettingsService, WatchProvider } from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';

/** A service as the app's answers name it. Field by field: the contract only ever grows by choice */
export const toService = (provider: WatchProvider): AppSettingsService => ({
  connection: connectionServiceOf(provider),
  id: provider.id,
  logo: provider.logo,
  name: provider.name,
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
