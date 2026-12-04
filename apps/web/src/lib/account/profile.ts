import 'server-only';

import { UpdateUserSchema } from '@tvseri.es/schemas';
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

/** A taken username (the API's 409) is `taken` */
export type ProfileError = ActionError | 'taken';

const TAKEN = {
  409: { code: 'UsernameAlreadyTaken', error: 'taken' },
} as const;

/** What a profile form sends: checked by the adapter before it signs in */
export const ProfileInputSchema = v.object({
  name: v.pipe(v.string(), v.maxLength(128)),
  username: v.pipe(v.string(), v.maxLength(128)),
});

type ProfileInput = v.InferOutput<typeof ProfileInputSchema>;

/**
 * Expires a user's public pages after a rename, as its caller can (a server
 * action: `revalidateUser`; a route handler: `revalidateUserInHandler`)
 */
type ExpireUser = (userId: string, usernames: ReadonlyArray<string>) => void;

/** What was saved: `saved` false when nothing differed; `renamed` on a new username */
type SavedProfile = ProfileInput &
  Readonly<{ renamed: boolean; saved: boolean }>;

/**
 * Saves the viewer's profile: `PUT /me` with only the fields that differ
 * from their account. The username rule (`UsernameSchema`) applies to a
 * username that is changing, never to the saved one. A taken username is
 * `taken` (409). A rename expires the pages under the old and the new
 * username (`expireUser`), so the old URLs stop working and the new ones
 * don't serve a cached 404.
 */
export async function updateProfileFor(
  ctx: ViewerContext,
  input: ProfileInput,
  expireUser: ExpireUser,
): Promise<ActionResult<SavedProfile, ProfileError> | NoProfile> {
  const user = await ctx.user();
  if (!user) {
    return noProfile;
  }
  const { name, username } = input;
  const nameChanged = name !== (user.name ?? '');
  const renamed = username !== user.username;
  if (!nameChanged && !renamed) {
    return okResult({ name, renamed, saved: false, username });
  }

  const body = v.safeParse(UpdateUserSchema, {
    ...(nameChanged && { name }),
    ...(renamed && { username }),
  });
  if (!body.success) {
    return actionError('invalid');
  }

  try {
    await apiFetch('/me', {
      accessToken: ctx.accessToken,
      body: body.output,
      method: 'PUT',
    });
  } catch (error) {
    return apiFailure('settings', error, TAKEN);
  }
  if (renamed) {
    expireUser(user.id, [user.username, username]);
  }
  return okResult({ name, renamed, saved: true, username });
}
