import { heldIn } from '@/lib/series/binge';

import { nextEpisode, parseCode } from './progress';
import type { MarkingOp, SeriesBase } from './types';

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

/**
 * The prefs change a write's marks make, as the API makes it in the same
 * request (`endWaits`): a new watch of a regular episode of the season
 * waited for, after the wait was chosen, ends the wait. Null otherwise.
 */
export function waitEndedBy(
  view: SeriesBase | undefined,
  ops: ReadonlyArray<MarkingOp>,
): MarkingOp | null {
  const wait = view?.prefs?.waitSeason;
  if (!wait) {
    return null;
  }
  const watches = ops.some(
    (op) =>
      op.kind === 'mark' &&
      Object.entries(op.records).some(
        ([code, record]) =>
          parseCode(code)?.seasonNumber === wait.season &&
          record.watchedAt > wait.at,
      ),
  );
  return watches ? { kind: 'prefs', patch: { waitSeason: null } } : null;
}
