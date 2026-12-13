import 'server-only';

import {
  type SeenShow,
  unseenShows,
} from '../../_components/overview/get-started/loadGetStarted';
import { loadViewerLibrary } from '../../_data/library';
import type { Profile } from '../../_data/profile';
import { loadTopRated } from '../../_data/trending';

/**
 * Day 0's "Seen any of these?": All-time favourites minus every show already
 * in the viewer's lists (Get started's rule, `unseenShows`). Unlike the
 * overview, no other block on the page borrows from it.
 */
export async function loadSeenChoices(
  profile: Profile,
): Promise<ReadonlyArray<SeenShow>> {
  const [shows, library] = await Promise.all([
    loadTopRated(),
    loadViewerLibrary(profile),
  ]);
  return unseenShows(shows ?? [], library);
}
