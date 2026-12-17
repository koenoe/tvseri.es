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
import { apiFailure } from '@/lib/actions/apiFailure';
import { type ActionResult, actionError, okResult } from '@/lib/actions/result';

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
  try {
    await setCountryFor(ctx, parsed.output);
  } catch (error) {
    return apiFailure('settings', error);
  }
  refresh();
  return okResult(undefined);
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
  let saved: ReadonlyArray<WatchProvider>;
  try {
    saved = await setServicesFor(ctx, parsed.output);
  } catch (error) {
    return apiFailure('settings', error);
  }
  // Not `refresh()`: the welcome saves here too, and its tiles keep their
  // own state, so the profile must not re-render on every tap. Settings is
  // the path re-rendered at once.
  revalidatePath('/settings', 'layout');
  return okResult(saved);
}
