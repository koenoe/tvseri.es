import { privateJson } from '@/app/api/_lib/answers';
import { checkUsername } from '@/lib/account/usernameCheck';
import { ownPagesRoute } from '../../handlers';

/**
 * Is `?username=` free for the signed-in viewer (`{ status: 'available' |
 * 'taken' }`, `checkUsername`)? Settings asks while the viewer types a new
 * one. Public data, but only a signed-in viewer asks. A GET, not a server
 * action: Next runs a tab's actions one at a time, so a check per pause in
 * typing would queue behind (and hold up) the profile's Save.
 */
export const GET = ownPagesRoute(async (viewer, req) => {
  const status = await checkUsername(
    viewer.id,
    req.nextUrl.searchParams.get('username') ?? '',
  );
  if (status === 'invalid') {
    return privateJson({ error: 'InvalidUsername' }, 400);
  }
  return Response.json({ status });
});
