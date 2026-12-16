'use client';

import type { WelcomeList } from '@tvseri.es/schemas';
import { useCallback, useEffect } from 'react';
import { useStore } from 'zustand';

import { type Grid, LOADING_GRID } from './gridPages';
import { useGridPages } from './TilesContext';

export type { Grid };

/**
 * One list of a step's grid, from `<TilesProvider>`'s grid store: read once
 * per scope, so step switches never leave a stale loading state and a new
 * region or set of services starts it again.
 */
export default function useSuggestions(list: WelcomeList) {
  const store = useGridPages();
  const grid = useStore(store, (state) => state.grids[list] ?? LOADING_GRID);
  const asked = useStore(store, (state) => state.grids[list] !== undefined);
  const load = useStore(store, (state) => state.load);

  useEffect(() => {
    if (!asked) {
      void load(list, 1);
    }
  }, [asked, list, load]);

  const more = useCallback(() => {
    if (grid.status !== 'more' && grid.nextPage) {
      void load(list, grid.nextPage);
    }
  }, [grid.nextPage, grid.status, list, load]);

  const retry = useCallback(
    () =>
      void load(
        list,
        grid.items.length > 0 && grid.nextPage ? grid.nextPage : 1,
      ),
    [grid.items.length, grid.nextPage, list, load],
  );

  return { grid, more, retry };
}
