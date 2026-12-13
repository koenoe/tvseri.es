'use client';

import {
  type AppWelcomeSuggestions,
  AppWelcomeSuggestionsSchema,
  type AppWelcomeTile,
  type WelcomeList,
} from '@tvseri.es/schemas';
import { useCallback, useEffect, useState } from 'react';

import { readAs } from '@/lib/api/readAs';

export type Grid = Readonly<{
  items: ReadonlyArray<AppWelcomeTile>;
  nextPage: number | null;
  status: 'error' | 'loading' | 'more' | 'ready';
}>;

const LOADING: Grid = { items: [], nextPage: null, status: 'loading' };

/** Each list's pages as far as Show more went, kept for the tab: a step opened again starts where it was */
const grids = new Map<WelcomeList, Grid>();

/** The picked services changed: every list starts again from them */
export const forgetSuggestions = () => grids.clear();

const pageUrl = (list: WelcomeList, page: number) =>
  `/api/me/welcome/suggestions?list=${list}&page=${page}`;

export const readSuggestions = (url: string) =>
  readAs(
    fetch(url, { credentials: 'same-origin' }),
    AppWelcomeSuggestionsSchema,
  );

/**
 * One list of a step's grid, a page at a time (Show more): its tiles with
 * the member's state as the server words it, then `onPage` with every page
 * that lands (the steps keep every tile they have shown).
 */
export default function useSuggestions(
  list: WelcomeList,
  onPage: (answer: AppWelcomeSuggestions) => void,
) {
  const [grid, setGrid] = useState<Grid>(() => grids.get(list) ?? LOADING);
  const [shown, setShown] = useState(list);
  if (shown !== list) {
    setShown(list);
    setGrid(grids.get(list) ?? LOADING);
  }

  const load = useCallback(
    async (page: number) => {
      const before = grids.get(list) ?? LOADING;
      const pending: Grid = {
        ...before,
        status: page > 1 ? 'more' : 'loading',
      };
      grids.set(list, pending);
      setGrid(pending);
      const answer = await readSuggestions(pageUrl(list, page));
      const settled: Grid = answer
        ? {
            items: page > 1 ? [...before.items, ...answer.items] : answer.items,
            nextPage: answer.nextPage,
            status: 'ready',
          }
        : { ...before, status: 'error' };
      grids.set(list, settled);
      setGrid((current) => (current === pending ? settled : current));
      if (answer) {
        onPage(answer);
      }
    },
    [list, onPage],
  );

  useEffect(() => {
    if (!grids.get(list)) {
      void load(1);
    }
  }, [list, load]);

  const more = useCallback(() => {
    if (grid.nextPage) {
      void load(grid.nextPage);
    }
  }, [grid.nextPage, load]);
  const retry = useCallback(
    () => void load(grid.items.length > 0 && grid.nextPage ? grid.nextPage : 1),
    [grid.items.length, grid.nextPage, load],
  );

  return { grid, more, retry };
}
