import 'server-only';

import type { User } from '@tvseri.es/schemas';
import type { NextRequest } from 'next/server';
import { privateJson } from '@/app/api/_lib/answers';
import auth from '@/auth';
import type { Viewer } from '@/auth/viewer';
import { resolveProfileUser } from '@/lib/profile/user';
import { openImportOf } from '@/lib/profile/views';

/**
 * The `/api/u/:username/*` handlers' profile, inside `viewerRoute` (which has
 * verified the viewer from the JWT; a visitor costs no `/me` call): the
 * read's token and the profile's id (what the reads take), or a 404 for an
 * unknown username. The viewer's own profile resolves like the page's
 * (`resolveProfileUser`), from their account, which also names their last
 * import while it can be undone (`openImport`: History's CSV tag links
 * there; null for anyone else's profile).
 */
export default async function requireProfile(
  req: NextRequest,
  viewer: Viewer,
  username: string,
): Promise<
  | Readonly<{ accessToken: string; openImport: string | null; userId: string }>
  | Response
> {
  let own: Promise<User | null> | null = null;
  const loadOwnUser = () => {
    own ??= auth(req).then((session) => session.user);
    return own;
  };
  const found = await resolveProfileUser(username, viewer.id, loadOwnUser);
  if (!found) {
    return privateJson({ error: 'User not found' }, 404);
  }
  return {
    accessToken: viewer.accessToken,
    openImport: found.isOwner
      ? openImportOf((await loadOwnUser())?.lastImport)
      : null,
    userId: found.user.id,
  };
}
