'use server';

import { missingUser } from '@/auth/missingUser';
import { cookieViewerWithProfile } from '@/auth/viewerContext';
import {
  type DeleteAccountError,
  deleteAccountFor,
} from '@/lib/account/deleteAccount';
import { isNoProfile } from '@/lib/actions/noProfile';
import { type ActionResult, actionError } from '@/lib/actions/result';

/**
 * Delete account, as the cookie's adapter over `deleteAccountFor` (which
 * only ever deletes the signed-in user).
 *
 * The session cookie is NOT touched here: a cookie change in a server action
 * re-renders the page signed out and would replace the "Account deleted"
 * state. The client ends the session next (`/api/auth/logout`, which also
 * revokes the refresh token). Until then the user's token already answers 401
 * on every API call.
 */
export async function deleteAccount(
  confirm: string,
): Promise<ActionResult<undefined, DeleteAccountError>> {
  const ctx = await cookieViewerWithProfile();
  if (!ctx) {
    return actionError(await missingUser());
  }
  const result = await deleteAccountFor(ctx, confirm);
  return isNoProfile(result) ? actionError(await missingUser()) : result;
}
