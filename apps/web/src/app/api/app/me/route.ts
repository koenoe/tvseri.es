import {
  type AppMe,
  type AppMeDeleted,
  ProfileInputSchema,
  type User,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { fetchMe } from '@/auth/me';
import { deleteAccountFor } from '@/lib/account/deleteAccount';
import { updateProfileFor } from '@/lib/account/profile';
import { isNoProfile } from '@/lib/actions/noProfile';
import { ApiError } from '@/lib/api/client';
import { resolveRegionFromHeaders } from '@/lib/geo';
import { revalidateUserInHandler } from '@/lib/stats/revalidateUser';

import { appError, appRoute } from '../_lib/appRoute';

/** Field by field, never spread: the contract only ever grows by choice */
const toAppMe = (user: User, headers: Headers): AppMe => ({
  createdAt: user.createdAt,
  email: user.email ?? null,
  id: user.id,
  name: user.name ?? null,
  region: resolveRegionFromHeaders(user, headers),
  username: user.username,
  welcomeSeen: user.welcomeSeenAt !== undefined,
});

/**
 * The app's launch and Settings read: who is signed in. The API's
 * `AccountGone` passes through (`appRoute`): the app signs out. A member
 * the API doesn't find is no proof the account is gone (as on the web,
 * `checkUser`), so it is a failed read, not a sign-out.
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppMe> => {
    const user = await fetchMe(viewer.accessToken);
    if (!user) {
      throw new ApiError(404, 'UserNotFound');
    }
    return toAppMe(user, req.headers);
  },
  // Sign-in's own read: a member is never kept from it by App Attest
  { integrity: 'exempt' },
);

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
  // Deleting an account must always work, attested or not
  { integrity: 'exempt' },
);

/**
 * Settings' Profile save, the web's rule and path (`updateProfileFor`): only
 * the fields that differ go to the API, the slug rule applies to a username
 * that is changing, and a rename expires the pages under both usernames.
 * Answers the member as saved, so the app replaces what it holds in one go.
 */
export const PUT = appRoute(async (viewer, req): Promise<AppMe | Response> => {
  const body: unknown = await req.json().catch(() => null);
  const input = v.safeParse(ProfileInputSchema, body);
  if (!input.success) {
    return appError('InvalidRequest', 400);
  }
  const result = await updateProfileFor(
    viewer,
    input.output,
    revalidateUserInHandler,
  );
  if (isNoProfile(result)) {
    throw new ApiError(404, 'UserNotFound');
  }
  if (!result.ok) {
    switch (result.error) {
      case 'taken':
        return appError('UsernameTaken', 409);
      case 'invalid':
        return appError('InvalidRequest', 400);
      case 'unauthenticated':
        return appError('Unauthorized', 401);
      default:
        return appError('Failed', 502);
    }
  }
  // The profile read before the save (`updateProfileFor` holds it), with
  // what the save changed
  const user = await viewer.user();
  if (!user) {
    throw new ApiError(404, 'UserNotFound');
  }
  const { name, username } = result.data;
  return toAppMe({ ...user, name, username }, req.headers);
});
