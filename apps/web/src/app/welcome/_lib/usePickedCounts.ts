'use client';

import { useMemo } from 'react';

import { isSeenState, isWatchingState, useTiles } from './TilesContext';

/**
 * How many series the viewer holds on Watching and on Watched now: the
 * counts on those steps' buttons ("Continue with 3"). A series marked on
 * Watched counts there only.
 */
export default function usePickedCounts() {
  const { known, seenHere, states } = useTiles();
  return useMemo(() => {
    let watching = 0;
    let watched = 0;
    for (const tile of known.values()) {
      const state = states.get(tile.seriesId) ?? tile.state;
      const markedOnWatched = seenHere.has(tile.seriesId);
      if (!markedOnWatched && isWatchingState(state)) {
        watching += 1;
      }
      if (isSeenState(state, markedOnWatched)) {
        watched += 1;
      }
    }
    return { watched, watching };
  }, [known, seenHere, states]);
}
