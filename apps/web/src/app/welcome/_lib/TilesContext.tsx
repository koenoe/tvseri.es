'use client';

import type {
  AppWelcomeState,
  AppWelcomeSuggestions,
  AppWelcomeTile,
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

import { useLoadLibraryIds } from '@/lib/marking/hooks';
import { useMarkingStoreApi } from '@/lib/marking/MarkingProvider';
import { liveTileState } from '@/lib/welcome/answers';

type Tiles = Readonly<{
  /** Every tile a grid or a search has shown, by series id */
  known: ReadonlyMap<number, AppWelcomeTile>;
  /** Each known tile's state now (the server's, then the tab's marks) */
  states: StateMap;
  /** Series marked in the watched step: they count there, not on Watching */
  seenHere: ReadonlySet<number>;
  clearProvisional: (seriesId: number, token: number) => void;
  markedHere: (seriesId: number) => void;
  remember: (answer: AppWelcomeSuggestions) => void;
  setProvisional: (seriesId: number, state: AppWelcomeState) => number;
}>;

const TilesContext = createContext<Tiles | null>(null);

export function useTiles(): Tiles {
  const tiles = use(TilesContext);
  if (!tiles) {
    throw new Error('Wrap the welcome in <TilesProvider>');
  }
  return tiles;
}

type StateMap = ReadonlyMap<number, AppWelcomeState>;

/**
 * The steps' shared memory of the series they showed: the watching step's
 * picks show in the watched step (and the reverse), and the step buttons
 * count them. One subscription to the marking store for every tile, so a
 * mark, an Undo or a mark elsewhere in the tab re-words the tiles it moved.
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
  const [provisional, setProvisionalMap] = useState<
    ReadonlyMap<number, Readonly<{ state: AppWelcomeState; token: number }>>
  >(() => new Map());
  const nextToken = useRef(0);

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
  const markedHere = useCallback((seriesId: number) => {
    setSeenHere((current) => new Set(current).add(seriesId));
  }, []);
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
  const last = useRef<Readonly<{ key: string; states: StateMap }> | null>(null);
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
    const key = JSON.stringify([...states]);
    if (last.current?.key !== key) {
      last.current = { key, states };
    }
    return last.current.states;
  }, [known, provisional, store]);
  const states = useSyncExternalStore(store.subscribe, read, read);

  const value = useMemo<Tiles>(
    () => ({
      clearProvisional,
      known,
      markedHere,
      remember,
      seenHere,
      setProvisional,
      states,
    }),
    [
      clearProvisional,
      known,
      markedHere,
      remember,
      seenHere,
      setProvisional,
      states,
    ],
  );
  return <TilesContext value={value}>{children}</TilesContext>;
}

/** On Watching from the watching step: watching, up to date or the watchlist */
export const isWatchingState = (state: AppWelcomeState | undefined) =>
  state?.kind === 'watching' ||
  state?.kind === 'watchlist' ||
  state?.kind === 'up-to-date';

/** Seen it all (or a season stop made here) */
export const isSeenState = (
  state: AppWelcomeState | undefined,
  markedHereToo: boolean,
) =>
  state?.kind === 'finished' ||
  state?.kind === 'up-to-date' ||
  (markedHereToo && Boolean(state));
