import type {
  AppWelcomeSuggestions,
  AppWelcomeTile,
  AppWelcomeTop,
  WelcomeList,
} from '@tvseri.es/schemas';
import { createStore } from 'zustand/vanilla';

import { scopeSearch, type WelcomeScope } from '@/lib/welcome/suggestionsQuery';

export type Grid = Readonly<{
  items: ReadonlyArray<AppWelcomeTile>;
  nextPage: number | null;
  status: 'error' | 'loading' | 'more' | 'ready';
}>;

export const LOADING_GRID: Grid = {
  items: [],
  nextPage: null,
  status: 'loading',
};

type Deps = Readonly<{
  /** One public page of a list; null when it couldn't be read */
  read: (
    scope: WelcomeScope,
    list: WelcomeList,
    page: number,
  ) => Promise<AppWelcomeSuggestions | null>;
  /** Takes a page's tiles in (the viewer's states with them) before it shows */
  settle: (answer: AppWelcomeSuggestions) => Promise<void>;
}>;

type GridPages = Readonly<{
  /** The region and services the grids are for */
  scope: WelcomeScope;
  grids: Readonly<Partial<Record<WelcomeList, Grid>>>;
  load: (list: WelcomeList, page: number) => Promise<void>;
  /**
   * The member's region or services changed: every grid starts again and
   * the watching list's first page is read at once (the next step's grid),
   * with today's top for the new scope riding on it
   */
  rescope: (scope: WelcomeScope) => Promise<AppWelcomeTop | null>;
}>;

const withoutRepeats = (
  existing: ReadonlyArray<AppWelcomeTile>,
  incoming: ReadonlyArray<AppWelcomeTile>,
) => {
  const seen = new Set(existing.map((tile) => tile.seriesId));
  return [...existing, ...incoming.filter((tile) => !seen.has(tile.seriesId))];
};

/**
 * The welcome's grids, page by page, for one scope at a time. A page shows
 * only once its tiles have settled, so a tile never flashes unpicked before
 * the viewer's state arrives; an answer for a scope that has since changed
 * is dropped.
 */
export function createGridPages(scope: WelcomeScope, deps: Deps) {
  return createStore<GridPages>()((set, get) => {
    const read = async (list: WelcomeList, page: number) => {
      const asked = get().scope;
      const before = get().grids[list] ?? LOADING_GRID;
      const pending: Grid = {
        ...before,
        status: page > 1 ? 'more' : 'loading',
      };
      set(({ grids }) => ({ grids: { ...grids, [list]: pending } }));
      const answer = await deps.read(asked, list, page);
      if (answer) {
        await deps.settle(answer);
      }
      if (get().scope !== asked) {
        return null;
      }
      const settled: Grid = answer
        ? {
            items:
              page > 1
                ? withoutRepeats(before.items, answer.items)
                : answer.items,
            nextPage: answer.nextPage,
            status: 'ready',
          }
        : { ...before, status: 'error' };
      set(({ grids }) => ({ grids: { ...grids, [list]: settled } }));
      return answer;
    };
    return {
      grids: {},
      load: async (list, page) => {
        await read(list, page);
      },
      rescope: async (next) => {
        if (scopeSearch(next) === scopeSearch(get().scope)) {
          return null;
        }
        set({ grids: {}, scope: next });
        return (await read('watching', 1))?.top ?? null;
      },
      scope,
    };
  });
}
