import 'server-only';

import {
  type UpdateWatchProvidersForUser,
  UserSchema,
  type WatchProvider,
} from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';

/**
 * Their token is enough (no `GET /me`). Each takes its input already checked
 * (`CountryCodeSchema`, `UpdateWatchProvidersForUserSchema`). A failed save
 * throws: the web's action words it (`apiFailure`), the app's door answers
 * it, where an `AccountGone` stays the sign-out.
 */

/**
 * `PUT /me { country }`: the region that decides which services and release
 * dates the viewer sees
 */
export async function setCountryFor(
  ctx: ViewerContext,
  country: string,
): Promise<void> {
  await apiFetch('/me', {
    accessToken: ctx.accessToken,
    body: { country },
    method: 'PUT',
  });
}

/**
 * `PUT /me/watch-providers`: the viewer's whole list of services. Answers
 * with the list the API kept, which keeps a connected service the list left
 * out.
 */
export async function setServicesFor(
  ctx: ViewerContext,
  input: UpdateWatchProvidersForUser,
): Promise<ReadonlyArray<WatchProvider>> {
  const saved = await apiFetch('/me/watch-providers', {
    accessToken: ctx.accessToken,
    body: input,
    method: 'PUT',
    schema: UserSchema,
  });
  return saved.watchProviders ?? [];
}
