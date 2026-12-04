'use server';

import { refresh } from 'next/cache';
import * as v from 'valibot';

import { missingUser } from '@/auth/missingUser';
import { setUserDisplayCookie } from '@/auth/sessionCookies';
import { cookieViewerWithProfile } from '@/auth/viewerContext';
import {
  type ProfileError,
  ProfileInputSchema,
  updateProfileFor,
} from '@/lib/account/profile';
import { isNoProfile } from '@/lib/actions/noProfile';
import { type ActionResult, actionError, okResult } from '@/lib/actions/result';
import { revalidateUser } from '@/lib/stats/revalidateUser';

/**
 * Saves the profile, as the cookie's adapter over `updateProfileFor`. A
 * rename also refreshes the header's display cookie; any saved change
 * re-renders the settings shell.
 */
export async function updateProfile(
  input: Readonly<{ name: string; username: string }>,
): Promise<
  ActionResult<Readonly<{ name: string; username: string }>, ProfileError>
> {
  const parsed = v.safeParse(ProfileInputSchema, input);
  if (!parsed.success) {
    return actionError('invalid');
  }
  const ctx = await cookieViewerWithProfile();
  if (!ctx) {
    return actionError(await missingUser());
  }
  const result = await updateProfileFor(ctx, parsed.output, revalidateUser);
  if (isNoProfile(result)) {
    return actionError(await missingUser());
  }
  if (!result.ok) {
    return result;
  }
  const { name, renamed, saved, username } = result.data;
  if (renamed) {
    // Keep the header's display-only username in step with the rename.
    await setUserDisplayCookie(username);
  }
  if (saved) {
    // Settings caches nothing a profile change touches (its counts are the
    // user's stats): re-rendering the page is enough
    refresh();
  }
  return okResult({ name, username });
}
