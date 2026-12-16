import {
  UpdateWatchProvidersForUserSchema,
  type WatchProviderInput,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

/**
 * The services a `PUT /me/watch-providers` sends, checked by the API's own
 * schema (a positive id; a name and the logo's TMDB path or '' when sent),
 * or null for a body the API refuses with a 400. The real API names each
 * service from TMDB by id; the stub keeps what the web and the app send
 * (they send the names their lists gave them), else names it by its id.
 */
export function providerInputs(
  body: unknown,
): ReadonlyArray<WatchProviderInput> | null {
  const parsed = v.safeParse(UpdateWatchProvidersForUserSchema, body);
  return parsed.success
    ? parsed.output.watchProviders.map((provider) => ({
        ...provider,
        logoPath: provider.logoPath ?? '',
        name: provider.name ?? `Service ${provider.id}`,
      }))
    : null;
}
