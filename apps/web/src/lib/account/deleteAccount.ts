import 'server-only';

import { DeleteAccountSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFailure } from '@/lib/actions/apiFailure';
import { type NoProfile, noProfile } from '@/lib/actions/noProfile';
import {
  type ActionError,
  type ActionResult,
  actionError,
  okResult,
} from '@/lib/actions/result';
import { apiFetch } from '@/lib/api/client';
import { expireDeletedUser } from '@/lib/stats/revalidateUser';

/**
 * `mismatch`: a typed username that isn't the viewer's (or the API's 400
 * for it). A 404 is a plain failure here.
 */
export type DeleteAccountError = ActionError | 'mismatch';

const STATUSES = {
  400: 'mismatch',
  404: 'failed',
} as const;

/**
 * Deletes the viewer's own account, never anyone else's: the one thing the
 * caller supplies is the typed confirmation, and it must equal their own
 * username (their profile, `ctx.user()`) before the API is called; what the
 * API receives is that username, never the typed text. Once the API accepts,
 * the profile and Stats pages go with the account (`expireDeletedUser`,
 * which leaves the page the request came from as it is). The session is
 * the caller's to end.
 */
export async function deleteAccountFor(
  ctx: ViewerContext,
  confirm: string,
): Promise<ActionResult<undefined, DeleteAccountError> | NoProfile> {
  const user = await ctx.user();
  if (!user) {
    return noProfile;
  }
  const parsed = v.safeParse(DeleteAccountSchema, { confirm });
  if (!parsed.success) {
    return actionError('invalid');
  }
  if (parsed.output.confirm.trim() !== user.username) {
    return actionError('mismatch');
  }

  try {
    await apiFetch('/me', {
      accessToken: ctx.accessToken,
      body: { confirm: user.username },
      method: 'DELETE',
    });
  } catch (error) {
    return apiFailure('deleteAccount', error, STATUSES);
  }
  expireDeletedUser(user.id, [user.username]);
  return okResult(undefined);
}
