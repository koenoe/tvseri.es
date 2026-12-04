import 'server-only';

import { privateJson } from '@/app/api/_lib/answers';
import type { ViewerContext } from '@/auth/viewerContext';
import { resolveProfileUser } from '@/lib/profile/user';
import { openImportOf } from '@/lib/profile/views';

/**
 * The `/api/u/:username/*` handlers' profile, for the viewer the route
 * verified (a visitor costs no `/me` call): the read's token and the
 * profile's id (what the reads take), or a 404 for an unknown username. The
 * viewer's own profile resolves like the page's (`resolveProfileUser`), from
 * their account (`ctx.user()`), which also names their last import while it
 * can be undone (`openImport`: History's CSV tag links there; null for
 * anyone else's profile).
 */
export default async function requireProfile(
  ctx: ViewerContext,
  username: string,
): Promise<
  | Readonly<{ accessToken: string; openImport: string | null; userId: string }>
  | Response
> {
  const found = await resolveProfileUser(username, ctx.id, ctx.user);
  if (!found) {
    return privateJson({ error: 'User not found' }, 404);
  }
  return {
    accessToken: ctx.accessToken,
    openImport: found.isOwner
      ? openImportOf((await ctx.user())?.lastImport)
      : null,
    userId: found.user.id,
  };
}
