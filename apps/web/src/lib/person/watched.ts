import 'server-only';

import type { Person, PersonWatched } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { isUnavailable, tryApi } from '@/lib/cache/unavailable';

import { loadShowsView } from './loaders';

/**
 * Private, never cached. The series are counted as the Shows list counts them
 * (announced work is not in it), so the page says one number everywhere. Null
 * for an unknown person; a failed read throws (the App API answers it as a
 * failed read, never as "watched nothing").
 */
export async function readPersonWatched(
  viewer: Readonly<{ accessToken: string }>,
  id: number,
  gender: Person['gender'],
): Promise<PersonWatched | null> {
  // The Shows count is read beside the viewer's marks, not after them: a
  // cold cache entry costs an API round trip. Without it the line keeps the
  // API's count.
  const [watched, shows] = await Promise.all([
    apiFetch<PersonWatched>('/me/person/:id/watched', {
      accessToken: viewer.accessToken,
      notFound: 'null',
      params: { id },
    }),
    loadShowsView(id, gender).catch(() => null),
  ]);
  if (!watched) {
    return null;
  }
  return shows && !isUnavailable(shows)
    ? { ...watched, totalShows: shows.total }
    : watched;
}

/** The page's watched line: null as well while the API is down */
export async function loadPersonWatched(
  viewer: Readonly<{ accessToken: string }>,
  id: number,
  gender: Person['gender'],
): Promise<PersonWatched | null> {
  const watched = await tryApi(() => readPersonWatched(viewer, id, gender));
  return isUnavailable(watched) ? null : watched;
}
