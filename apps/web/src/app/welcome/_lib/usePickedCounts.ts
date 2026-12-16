'use client';

import { useMemo } from 'react';

import { pickedCounts } from '@/lib/welcome/standing';

import { useTiles } from './TilesContext';

/**
 * How many series Watching and Watched show ticked now: the counts on
 * those steps' buttons ("Continue with 3"), by the rule that draws the ✓
 * (`welcomeStanding`)
 */
export default function usePickedCounts() {
  const { known, seenHere, states } = useTiles();
  return useMemo(
    () =>
      pickedCounts(
        [...known.values()].map((tile) => ({
          markedOnWatched: seenHere.has(tile.seriesId),
          state: states.get(tile.seriesId) ?? tile.state,
        })),
      ),
    [known, seenHere, states],
  );
}
