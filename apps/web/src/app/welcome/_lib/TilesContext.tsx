'use client';

import {
  type AppWelcomeState,
  type AppWelcomeSuggestions,
  AppWelcomeSuggestionsSchema,
  type AppWelcomeTile,
  type WelcomeList,
} from '@tvseri.es/schemas';
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { readAs } from '@/lib/api/readAs';
import { useLoadLibraryIds } from '@/lib/marking/hooks';
import { useMarkingStoreApi } from '@/lib/marking/MarkingProvider';
import { liveTileState } from '@/lib/welcome/answers';
import { type WelcomeCard, WelcomeCardSchema } from '@/lib/welcome/card';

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

const pageUrl = (list: WelcomeList, page: number) =>
  `/api/me/welcome/suggestions?list=${list}&page=${page}`;

export const readSuggestions = (url: string, signal?: AbortSignal) =>
  readAs(
    fetch(url, { credentials: 'same-origin', signal }),
    AppWelcomeSuggestionsSchema,
  );

function mergeUniqueTiles(
  existing: ReadonlyArray<AppWelcomeTile>,
  incoming: ReadonlyArray<AppWelcomeTile>,
): ReadonlyArray<AppWelcomeTile> {
  const seen = new Set(existing.map((tile) => tile.seriesId));
  return [...existing, ...incoming.filter((tile) => !seen.has(tile.seriesId))];
}

type StateMap = ReadonlyMap<number, AppWelcomeState>;

type Tiles = Readonly<{
  /** Every tile a grid or a search has shown, by series id */
  known: ReadonlyMap<number, AppWelcomeTile>;
  /** Each known tile's state now (the server's, then the tab's marks) */
  states: StateMap;
  /** Series marked in the watched step: they count there, not on Watching */
  seenHere: ReadonlySet<number>;
  /** True once the viewer explicitly removed a pick during this welcome visit */
  removedAny: boolean;
  clearProvisional: (seriesId: number, token: number) => void;
  getGrid: (list: WelcomeList) => Grid | undefined;
  loadGrid: (list: WelcomeList, page: number) => Promise<void>;
  markedHere: (seriesId: number) => void;
  markRemoved: () => void;
  preloadCard: (seriesId: number) => Promise<WelcomeCard | null>;
  remember: (answer: AppWelcomeSuggestions) => void;
  resetCaches: () => void;
  setProvisional: (seriesId: number, state: AppWelcomeState) => number;
  subscribeGrids: (listener: () => void) => () => void;
  unmarkHere: (seriesId: number) => void;
}>;

const TilesContext = createContext<Tiles | null>(null);

export function useTiles(): Tiles {
  const tiles = use(TilesContext);
  if (!tiles) {
    throw new Error('Wrap the welcome in <TilesProvider>');
  }
  return tiles;
}

function sameStates(a: StateMap, b: StateMap): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const [id, state] of a) {
    const other = b.get(id);
    if (other === undefined && !b.has(id)) {
      return false;
    }
    if (state?.kind !== other?.kind || state?.label !== other?.label) {
      return false;
    }
  }
  return true;
}

/**
 * The steps' shared memory of the series they showed, suggestion pages, and
 * preloaded focus cards. Scoped to `<Welcome>` so navigating away, editing
 * Settings, or switching accounts always starts clean with zero stale data.
 */
export function TilesProvider({ children }: Readonly<{ children: ReactNode }>) {
  const store = useMarkingStoreApi();
  useLoadLibraryIds();
  const [known, setKnown] = useState<ReadonlyMap<number, AppWelcomeTile>>(
    () => new Map(),
  );
  const [seenHere, setSeenHere] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const [removedAny, setRemovedAny] = useState(false);
  const [provisional, setProvisionalMap] = useState<
    ReadonlyMap<number, Readonly<{ state: AppWelcomeState; token: number }>>
  >(() => new Map());
  const nextToken = useRef(0);

  // Per-mount suggestion grids & focus-card caches (never leaked across visits)
  const gridsRef = useRef(new Map<WelcomeList, Grid>());
  const gridEpochRef = useRef(0);
  const gridListenersRef = useRef(new Set<() => void>());
  const cardsRef = useRef(new Map<number, Promise<WelcomeCard | null>>());
  const cardEpochRef = useRef(0);

  const notifyGrids = useCallback(() => {
    for (const listener of gridListenersRef.current) {
      listener();
    }
  }, []);

  const remember = useCallback((answer: AppWelcomeSuggestions) => {
    setKnown((current) => {
      const next = new Map(current);
      for (const tile of answer.items) {
        // the first answer's words stand; the store words it after a mark
        if (!next.has(tile.seriesId)) {
          next.set(tile.seriesId, tile);
        }
      }
      return next;
    });
  }, []);

  const getGrid = useCallback(
    (list: WelcomeList): Grid | undefined => gridsRef.current.get(list),
    [],
  );

  const subscribeGrids = useCallback((listener: () => void) => {
    gridListenersRef.current.add(listener);
    return () => {
      gridListenersRef.current.delete(listener);
    };
  }, []);

  const loadGrid = useCallback(
    async (list: WelcomeList, page: number) => {
      const epoch = gridEpochRef.current;
      const before = gridsRef.current.get(list) ?? LOADING_GRID;
      const pending: Grid = {
        ...before,
        status: page > 1 ? 'more' : 'loading',
      };
      gridsRef.current.set(list, pending);
      notifyGrids();
      const answer = await readSuggestions(pageUrl(list, page));
      if (epoch !== gridEpochRef.current) {
        return;
      }
      const settled: Grid = answer
        ? {
            items:
              page > 1
                ? mergeUniqueTiles(before.items, answer.items)
                : answer.items,
            nextPage: answer.nextPage,
            status: 'ready',
          }
        : { ...before, status: 'error' };
      gridsRef.current.set(list, settled);
      notifyGrids();
      if (answer) {
        remember(answer);
      }
    },
    [notifyGrids, remember],
  );

  const preloadCard = useCallback(
    (seriesId: number): Promise<WelcomeCard | null> => {
      const existing = cardsRef.current.get(seriesId);
      if (existing) {
        return existing;
      }
      const epoch = cardEpochRef.current;
      const read = readAs(
        fetch(`/api/me/welcome/series/${seriesId}`, {
          credentials: 'same-origin',
        }),
        WelcomeCardSchema,
      ).then((card) => {
        if (!card && epoch === cardEpochRef.current) {
          cardsRef.current.delete(seriesId);
        }
        return card;
      });
      cardsRef.current.set(seriesId, read);
      return read;
    },
    [],
  );

  const resetCaches = useCallback(() => {
    gridEpochRef.current += 1;
    gridsRef.current.clear();
    cardEpochRef.current += 1;
    cardsRef.current.clear();
    notifyGrids();
  }, [notifyGrids]);

  const markedHere = useCallback((seriesId: number) => {
    setSeenHere((current) => {
      if (current.has(seriesId)) {
        return current;
      }
      return new Set(current).add(seriesId);
    });
  }, []);
  const unmarkHere = useCallback((seriesId: number) => {
    setSeenHere((current) => {
      if (!current.has(seriesId)) {
        return current;
      }
      const next = new Set(current);
      next.delete(seriesId);
      return next;
    });
  }, []);
  const markRemoved = useCallback(() => setRemovedAny(true), []);
  const setProvisional = useCallback(
    (seriesId: number, state: AppWelcomeState) => {
      nextToken.current += 1;
      const token = nextToken.current;
      setProvisionalMap((current) => {
        const next = new Map(current);
        next.set(seriesId, { state, token });
        return next;
      });
      return token;
    },
    [],
  );
  const clearProvisional = useCallback((seriesId: number, token: number) => {
    setProvisionalMap((current) => {
      const entry = current.get(seriesId);
      if (!entry || entry.token !== token) {
        return current;
      }
      const next = new Map(current);
      next.delete(seriesId);
      return next;
    });
  }, []);

  // Every tile's state; the same map until one of them changes, so the
  // steps re-render only for a change they draw
  const last = useRef<StateMap | null>(null);
  const read = useCallback((): StateMap => {
    const { library, series } = store.getState();
    const ids = library.status === 'ready' ? library.ids : null;
    const states: StateMap = new Map(
      [...known.values()].map((tile) => {
        const pending = provisional.get(tile.seriesId);
        return [
          tile.seriesId,
          pending
            ? pending.state
            : liveTileState(
                tile.state,
                series[tile.seriesId]?.view,
                ids,
                tile.seriesId,
              ),
        ];
      }),
    );
    if (!last.current || !sameStates(last.current, states)) {
      last.current = states;
    }
    return last.current;
  }, [known, provisional, store]);
  const states = useSyncExternalStore(store.subscribe, read, read);

  const value = useMemo<Tiles>(
    () => ({
      clearProvisional,
      getGrid,
      known,
      loadGrid,
      markedHere,
      markRemoved,
      preloadCard,
      remember,
      removedAny,
      resetCaches,
      seenHere,
      setProvisional,
      states,
      subscribeGrids,
      unmarkHere,
    }),
    [
      clearProvisional,
      getGrid,
      known,
      loadGrid,
      markedHere,
      markRemoved,
      preloadCard,
      remember,
      removedAny,
      resetCaches,
      seenHere,
      setProvisional,
      states,
      subscribeGrids,
      unmarkHere,
    ],
  );
  return <TilesContext value={value}>{children}</TilesContext>;
}

/** On Watching from the watching step: watching, up to date or the watchlist */
export const isWatchingState = (state: AppWelcomeState | undefined) =>
  state?.kind === 'watching' ||
  state?.kind === 'watchlist' ||
  state?.kind === 'up-to-date';

/** Held on Watching from step 2 (not seen-all / not marked on Watched) */
export const isHeldOnWatching = (
  state: AppWelcomeState | undefined,
  markedOnWatched: boolean,
) =>
  !markedOnWatched &&
  (state?.kind === 'watching' || state?.kind === 'watchlist');

/** Seen it all (or a season stop made here) */
export const isSeenState = (
  state: AppWelcomeState | undefined,
  markedHereToo: boolean,
) =>
  state?.kind === 'finished' ||
  state?.kind === 'up-to-date' ||
  (markedHereToo && Boolean(state));
