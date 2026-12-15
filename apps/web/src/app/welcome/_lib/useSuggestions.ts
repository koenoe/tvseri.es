'use client';

import type { WelcomeList } from '@tvseri.es/schemas';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import {
  type Grid,
  LOADING_GRID,
  readSuggestions,
  useTiles,
} from './TilesContext';

export { type Grid, readSuggestions };

/**
 * One list of a step's grid, backed by `<TilesProvider>`'s mount-scoped cache
 * so step switches never leave a stale loading state and navigating away or
 * switching accounts starts clean.
 */
export default function useSuggestions(list: WelcomeList) {
  const { getGrid, loadGrid, subscribeGrids } = useTiles();

  const read = useCallback(
    (): Grid => getGrid(list) ?? LOADING_GRID,
    [getGrid, list],
  );
  const grid = useSyncExternalStore(subscribeGrids, read, read);

  useEffect(() => {
    if (!getGrid(list)) {
      void loadGrid(list, 1);
    }
  }, [getGrid, list, loadGrid]);

  const more = useCallback(() => {
    if (grid.status !== 'more' && grid.nextPage) {
      void loadGrid(list, grid.nextPage);
    }
  }, [grid.nextPage, grid.status, list, loadGrid]);

  const retry = useCallback(
    () =>
      void loadGrid(
        list,
        grid.items.length > 0 && grid.nextPage ? grid.nextPage : 1,
      ),
    [grid.items.length, grid.nextPage, list, loadGrid],
  );

  return { grid, more, retry };
}
