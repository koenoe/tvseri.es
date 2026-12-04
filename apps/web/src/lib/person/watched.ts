import 'server-only';

import type { Person, PersonWatched } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { isUnavailable, tryApi } from '@/lib/cache/unavailable';

import { loadShowsView } from './loaders';

/**
 * The viewer's watched line (private, never cached): their marks in the
 * person's series, with the series counted as the Shows list counts them
 * (announced work is not in it), so the page says one number everywhere.
 * Null for an unknown person or while the API is down.
 */
export async function loadPersonWatched(
  viewer: Readonly<{ accessToken: string }>,
  id: number,
  gender: Person['gender'],
): Promise<PersonWatched | null> {
  // The Shows count is read beside the viewer's marks, not after them: a
  // cold cache entry costs an API round trip. Without it the line keeps the
  // API's count.
  const [watched, shows] = await Promise.all([
    tryApi(() =>
      apiFetch<PersonWatched>('/me/person/:id/watched', {
        accessToken: viewer.accessToken,
        notFound: 'null',
        params: { id },
      }),
    ),
    loadShowsView(id, gender).catch(() => null),
  ]);
  if (!watched || isUnavailable(watched)) {
    return null;
  }
  return shows && !isUnavailable(shows)
    ? { ...watched, totalShows: shows.total }
    : watched;
}
