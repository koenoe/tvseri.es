import 'server-only';

import type { User } from '@tvseri.es/schemas';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound, permanentRedirect, unauthorized } from 'next/navigation';
import { cookieViewer, cookieViewerWithProfile } from '@/auth/viewerContext';
import { getRegionFromHeaders } from '@/lib/geo';
import {
  loadProfileUser,
  type ProfileUser,
  type ProfileViewer,
  resolveProfileUser,
} from '@/lib/profile/user';
import profilePath, { type ProfileSegment } from '@/lib/routing/profilePath';

import { orNull } from '../_lib/orNull';
import { looksLikeOwnProfile } from './ownerHint';

/**
 * Who is looking at whose profile. The viewer is the verified token's id
 * and the token itself (`cookieViewer`), so no `GET /me` sits in front of a
 * visitor's profile read. The owner's own profile is their account
 * (`resolveProfileUser`, `viewer.user()`): one `GET /me`, shared per request
 * with the owner's blocks that draw their country (`loadOwnAccount`).
 */
export type Profile = Readonly<{
  user: ProfileUser;
  viewerId: string;
  accessToken: string;
  viewer: ProfileViewer;
  /**
   * Where the viewer is (the geo headers, `lib/geo`), resolved once here for
   * every block's reads: the API puts the viewer's saved country first
   */
  region: string;
}>;

export type ProfileParams = Promise<Readonly<{ username: string }>>;

/**
 * Every `/u/*` page except stats: signed out is the 401 page (every
 * profile is visible to signed-in users, no private profiles), an unknown
 * user is the 404, signed out too (the public Stats pages show who exists
 * anyway, so a made-up handle shouldn't ask you to sign in). Signed out
 * costs the one read the page's metadata makes too; a failed read keeps
 * the 401. Call it inside a Suspense hole: it
 * reads the session. The viewer and the API GETs are memoised per
 * render, so every hole of a page can call it.
 *
 * The page's own hole passes its segment (`at`): another spelling the API
 * resolves (`/u/Rae`) then goes to the canonical URL, one URL per user as on
 * Stats. Its query is not carried over.
 */
export async function getProfile(
  params: ProfileParams,
  at?: ProfileSegment,
): Promise<Profile> {
  const [{ username }, viewer, headerStore] = await Promise.all([
    params,
    cookieViewer(),
    headers(),
  ]);
  if (!viewer) {
    if ((await loadProfileUser(username).catch(() => undefined)) === null) {
      notFound();
    }
    unauthorized();
  }
  if (await looksLikeOwnProfile(username)) {
    // Your own profile is your account: its `GET /me` starts beside the
    // lookup instead of after it (`viewer.user()` shares it per request).
    // Observed here, so a wrong guess leaves no unhandled rejection.
    viewer.user().catch(() => undefined);
  }
  const found = await resolveProfileUser(username, viewer.id, viewer.user);
  if (!found) {
    notFound();
  }
  if (at !== undefined && found.user.username !== username) {
    permanentRedirect(profilePath(found.user.username, at));
  }
  return {
    accessToken: viewer.accessToken,
    region: getRegionFromHeaders(headerStore),
    user: found.user,
    viewer: found.isOwner ? 'owner' : 'visitor',
    viewerId: viewer.id,
  };
}

/**
 * The owner's own account (their country and services: the profile read
 * has only their id), for a block drawn on their own profile; null signed
 * out or when it can't be read
 */
export async function loadOwnAccount(): Promise<User | null> {
  const viewer = await cookieViewerWithProfile();
  return viewer ? viewer.user() : null;
}

/**
 * `getProfile` for a nicety beside a block (a count, a line that names
 * them): null when the profile read failed (the identity says so), so it
 * leaves its space empty instead of failing too. A 404 or 401 passes.
 */
export const getProfileOrNull = (
  params: ProfileParams,
): Promise<Profile | null> => orNull(getProfile(params));

/** The token every private profile read passes */
export const withToken = (profile: Profile) =>
  ({ accessToken: profile.accessToken }) as const;

/**
 * A profile page's metadata: its title for `username`, and none for a user
 * that doesn't exist or is being deleted (the page 404s inside its stream,
 * after the head was sent, so the head must not name the user). The same
 * `GET /user/by-username` the page makes, deduped per request. A failed read
 * keeps the title: the page says what went wrong.
 */
export async function profileMetadata(
  params: ProfileParams,
  title: (username: string) => string,
): Promise<Metadata> {
  const { username } = await params;
  const user = await loadProfileUser(username).catch(() => undefined);
  return user === null
    ? { robots: { index: false } }
    : { robots: { index: false }, title: title(username) };
}
