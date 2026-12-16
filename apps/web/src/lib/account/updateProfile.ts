'use server';

import { ProfileInputSchema } from '@tvseri.es/schemas';
import { refresh } from 'next/cache';
import * as v from 'valibot';

import { missingUser } from '@/auth/missingUser';
import { setUserDisplayCookie } from '@/auth/sessionCookies';
import { cookieViewerWithProfile } from '@/auth/viewerContext';
import { type ProfileError, updateProfileFor } from '@/lib/account/profile';
import { isNoProfile } from '@/lib/actions/noProfile';
import { type ActionResult, actionError, okResult } from '@/lib/actions/result';
import { revalidateUser } from '@/lib/stats/revalidateUser';

/** The cookie's adapter over `updateProfileFor`. */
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
    await setUserDisplayCookie(username);
  }
  if (saved) {
    // Settings caches nothing a profile change touches (its counts are the
    // user's stats): re-rendering the page is enough
    refresh();
  }
  return okResult({ name, username });
}
