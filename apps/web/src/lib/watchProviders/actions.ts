'use server';

import {
  CountryCodeSchema,
  type UpdateWatchProvidersForUser,
  UpdateWatchProvidersForUserSchema,
  type WatchProvider,
} from '@tvseri.es/schemas';
import { refresh, revalidatePath } from 'next/cache';
import * as v from 'valibot';

import { cookieViewer } from '@/auth/viewerContext';
import { setCountryFor, setServicesFor } from '@/lib/account/services';
import { type ActionResult, actionError } from '@/lib/actions/result';

/**
 * The region and the services, as the cookie's adapters over
 * `lib/account/services.ts`: each checks its input, then the session.
 */

/** The new region's services load with the refreshed page */
export async function updateCountry(country: string): Promise<ActionResult> {
  const parsed = v.safeParse(CountryCodeSchema, country);
  if (!parsed.success) {
    return actionError('invalid');
  }
  const ctx = await cookieViewer();
  if (!ctx) {
    return actionError('unauthenticated');
  }
  const result = await setCountryFor(ctx, parsed.output);
  if (result.ok) {
    refresh();
  }
  return result;
}

/** Answers with the list the API kept */
export async function updateWatchProviders(
  input: UpdateWatchProvidersForUser,
): Promise<ActionResult<ReadonlyArray<WatchProvider>>> {
  const parsed = v.safeParse(UpdateWatchProvidersForUserSchema, input);
  if (!parsed.success) {
    return actionError('invalid');
  }
  const ctx = await cookieViewer();
  if (!ctx) {
    return actionError('unauthenticated');
  }
  const result = await setServicesFor(ctx, parsed.output);
  if (result.ok) {
    // Not `refresh()`: Get started saves here too, and its tiles keep their
    // own state, so the profile must not re-render on every tap. Settings is
    // the path re-rendered at once.
    revalidatePath('/settings', 'layout');
  }
  return result;
}
