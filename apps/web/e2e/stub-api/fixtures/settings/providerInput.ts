import {
  UpdateWatchProvidersForUserSchema,
  type WatchProviderInput,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

/**
 * The services a `PUT /me/watch-providers` sends, checked by the API's own
 * schema (a positive id, a name, the logo's TMDB path or '': the API builds
 * `logo` from it), or null for a body the API refuses with a 400
 */
export function providerInputs(
  body: unknown,
): ReadonlyArray<WatchProviderInput> | null {
  const parsed = v.safeParse(UpdateWatchProvidersForUserSchema, body);
  return parsed.success ? parsed.output.watchProviders : null;
}
