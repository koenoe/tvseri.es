import {
  UpdateWatchProvidersForUserSchema,
  type WatchProvider,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

/**
 * The services a `PUT /me/watch-providers` saves, checked by the API's own
 * schema (ids only), or null for a body the API refuses with a 400. As the
 * real API names each service from TMDB by id, the stub names it from the
 * fixture services it knows (`known`), else by its id.
 */
export function providerInputs(
  body: unknown,
  known: ReadonlyArray<WatchProvider>,
): ReadonlyArray<WatchProvider> | null {
  const parsed = v.safeParse(UpdateWatchProvidersForUserSchema, body);
  return parsed.success
    ? parsed.output.watchProviders.map(
        ({ id }) =>
          known.find((provider) => provider.id === id) ?? {
            id,
            logo: '',
            logoPath: '',
            name: `Service ${id}`,
          },
      )
    : null;
}
