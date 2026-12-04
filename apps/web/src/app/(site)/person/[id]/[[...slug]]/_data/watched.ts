import type { Person, PersonWatched } from '@tvseri.es/schemas';

import { getViewer } from '@/auth/viewer';
import { loadPersonWatched } from '@/lib/person/watched';

/** The signed-in viewer's watched line on this page; null signed out */
export async function loadViewerPersonWatched(
  id: number,
  gender: Person['gender'],
): Promise<PersonWatched | null> {
  const viewer = await getViewer();
  return viewer ? loadPersonWatched(viewer, id, gender) : null;
}
