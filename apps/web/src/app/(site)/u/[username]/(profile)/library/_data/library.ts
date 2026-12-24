import 'server-only';

import { type SeenShow, unseenShows } from '@/lib/profile/unseenShows';
import { loadTopRatedOrNull } from '@/lib/series/topRated';

import { loadViewerLibrary } from '../../_data/library';
import type { Profile } from '../../_data/profile';

/**
 * Day 0's "Seen any of these?": All-time favourites minus every show already
 * in the viewer's lists (`unseenShows`). Unlike the
 * overview, no other block on the page borrows from it.
 */
export async function loadSeenChoices(
  profile: Profile,
): Promise<ReadonlyArray<SeenShow>> {
  const [shows, library] = await Promise.all([
    loadTopRatedOrNull(),
    loadViewerLibrary(profile),
  ]);
  return unseenShows(shows ?? [], library);
}
