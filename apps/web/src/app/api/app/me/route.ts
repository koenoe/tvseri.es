import type { AppMe, User } from '@tvseri.es/schemas';

import { fetchMe } from '@/auth/me';
import { ApiError } from '@/lib/api/client';
import { resolveRegionFromHeaders } from '@/lib/geo';

import { appRoute } from '../_lib/appRoute';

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
