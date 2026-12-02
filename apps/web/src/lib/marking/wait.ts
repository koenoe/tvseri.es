import { heldIn } from '@/lib/series/binge';

import { nextEpisode } from './progress';
import type { SeriesBase } from './types';

/**
 * The overview's `isWaiting` for a wait chosen in this tab (B on a tile):
 * the show leaves the "watch this now" lanes while its next episode is in
 * the held season; one still watching an earlier season stays. The next
 * load has the server leave it out.
 */
export function setAsideByWait(view: SeriesBase | undefined): boolean {
  const held = view ? heldIn(view.binge, view.prefs?.waitSeason) : null;
  if (!view || !held) {
    return false;
  }
  const next = nextEpisode(view);
  return (next?.seasonNumber ?? held.season) >= held.season;
}
