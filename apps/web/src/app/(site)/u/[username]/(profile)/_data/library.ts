import 'server-only';

import type {
  LibraryCounts,
  LibraryIds,
  LibrarySummary,
} from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { tryApi, type Unavailable } from '@/lib/cache/unavailable';
import type { LibraryRead } from '@/lib/profile/shelfPage';

import { orNull } from '../_lib/orNull';
import { type Profile, withToken } from './profile';

/**
 * The VIEWER's own show ids (`GET /me/library-ids`, one call per render):
 * "New to you" tags and relation pills on someone else's profile. Null when
 * it fails: the tags are a nicety, never a reason to fail a block.
 */
export const loadViewerLibrary = (
  profile: Profile,
): Promise<LibraryIds | null> =>
  orNull(apiFetch<LibraryIds>('/me/library-ids', withToken(profile)));

/**
 * The shelf counts (`GET /user/:id/library`, one partition read). The nav,
 * the chips and the header share it: `apiFetch` dedupes it per render. An
 * outage is `Unavailable`: the counts then stay ghosts.
 */
export function loadLibrarySummary({
  accessToken,
  userId,
}: LibraryRead): Promise<LibraryCounts | Unavailable> {
  return tryApi(async () => {
    const summary = await apiFetch<LibrarySummary>('/user/:id/library', {
      accessToken,
      params: { id: userId },
    });
    return summary.counts;
  });
}
