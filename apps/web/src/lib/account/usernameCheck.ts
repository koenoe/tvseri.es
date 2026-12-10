import 'server-only';

import { UsernameSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { lookupUsernameOwner } from '@/lib/profile/user';

/**
 * Is a new username free for `viewerId`? Settings asks while the member
 * types one, on the web and in the app. A username the rule refuses is
 * `invalid`, never looked up; the member's own counts as free. The lookup
 * answers 404 for a free one (`lookupUsernameOwner`, on its own CDN key).
 */
export async function checkUsername(
  viewerId: string,
  username: string,
): Promise<'available' | 'invalid' | 'taken'> {
  if (!v.is(UsernameSchema, username)) {
    return 'invalid';
  }
  const owner = await lookupUsernameOwner(username);
  return owner && owner !== viewerId ? 'taken' : 'available';
}
