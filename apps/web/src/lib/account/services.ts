import 'server-only';

import {
  type UpdateWatchProvidersForUser,
  type User,
  UserSchema,
  type WatchProvider,
} from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFailure } from '@/lib/actions/apiFailure';
import { type ActionResult, okResult } from '@/lib/actions/result';
import { apiFetch } from '@/lib/api/client';

/**
 * Where the viewer is and what they watch on: their token is enough (no
 * `GET /me`). Each takes its input already checked
 * (`CountryCodeSchema`, `UpdateWatchProvidersForUserSchema`).
 */

/**
 * `PUT /me { country }`: the region that decides which services and release
 * dates the viewer sees
 */
export async function setCountryFor(
  ctx: ViewerContext,
  country: string,
): Promise<ActionResult> {
  try {
    await apiFetch('/me', {
      accessToken: ctx.accessToken,
      body: { country },
      method: 'PUT',
    });
  } catch (error) {
    return apiFailure('settings', error);
  }
  return okResult(undefined);
}

/**
 * `PUT /me/watch-providers`: the viewer's whole list of services. Answers
 * with the list the API kept, which keeps a connected service the list left
 * out.
 */
export async function setServicesFor(
  ctx: ViewerContext,
  input: UpdateWatchProvidersForUser,
): Promise<ActionResult<ReadonlyArray<WatchProvider>>> {
  let saved: User;
  try {
    saved = await apiFetch('/me/watch-providers', {
      accessToken: ctx.accessToken,
      body: input,
      method: 'PUT',
      schema: UserSchema,
    });
  } catch (error) {
    return apiFailure('settings', error);
  }
  return okResult(saved.watchProviders ?? []);
}
