import type { AppMe, AppMeDeleted, User } from '@tvseri.es/schemas';

import { fetchMe } from '@/auth/me';
import { deleteAccountFor } from '@/lib/account/deleteAccount';
import { isNoProfile } from '@/lib/actions/noProfile';
import { ApiError } from '@/lib/api/client';
import { resolveRegionFromHeaders } from '@/lib/geo';

import { appError, appRoute } from '../_lib/appRoute';

/** Field by field, never spread: the contract only ever grows by choice */
const toAppMe = (user: User, headers: Headers): AppMe => ({
  email: user.email ?? null,
  id: user.id,
  name: user.name ?? null,
  region: resolveRegionFromHeaders(user, headers),
  username: user.username,
});

/**
 * The app's launch and Settings read: who is signed in. The API's
 * `AccountGone` passes through (`appRoute`): the app signs out. A member
 * the API doesn't find is no proof the account is gone (as on the web,
 * `checkUser`), so it is a failed read, not a sign-out.
 */
export const GET = appRoute(async (viewer, req): Promise<AppMe> => {
  const user = await fetchMe(viewer.accessToken);
  if (!user) {
    throw new ApiError(404, 'UserNotFound');
  }
  return toAppMe(user, req.headers);
});

/** The typed username from the body; anything else is no username */
const typedUsername = async (req: Request): Promise<string> => {
  const body: unknown = await req.json().catch(() => null);
  return typeof body === 'object' &&
    body !== null &&
    'confirm' in body &&
    typeof body.confirm === 'string'
    ? body.confirm
    : '';
};

/**
 * Settings' Delete account, the web's rule and path (`deleteAccountFor`):
 * the typed username must be the member's own, else `UsernameMismatch` and
 * nothing is deleted; the API then queues the deletion. The app ends its
 * session next. An account already being deleted answers `AccountGone`.
 */
export const DELETE = appRoute(
  async (viewer, req): Promise<AppMeDeleted | Response> => {
    const result = await deleteAccountFor(viewer, await typedUsername(req));
    if (isNoProfile(result)) {
      throw new ApiError(404, 'UserNotFound');
    }
    if (result.ok) {
      return { deleted: true };
    }
    switch (result.error) {
      case 'invalid':
      case 'mismatch':
        return appError('UsernameMismatch', 400);
      case 'unauthenticated':
        return appError('Unauthorized', 401);
      default:
        return appError('Failed', 502);
    }
  },
);
