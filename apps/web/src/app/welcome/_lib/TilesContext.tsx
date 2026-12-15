'use client';

import {
  type AppWelcomeState,
  type AppWelcomeStates,
  AppWelcomeStatesSchema,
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
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useStore } from 'zustand';

import { readAs } from '@/lib/api/readAs';
import { useLoadLibraryIds } from '@/lib/marking/hooks';
import { useMarkingStoreApi } from '@/lib/marking/MarkingProvider';
import type { MarkingStoreApi } from '@/lib/marking/store';
import { liveTileState } from '@/lib/welcome/answers';
import { type WelcomeCard, WelcomeCardSchema } from '@/lib/welcome/card';
import {
  scopeSearch,
  suggestionsSearch,
  type WelcomeScope,
} from '@/lib/welcome/suggestionsQuery';

import { createGridPages } from './gridPages';
import { createKnownTiles } from './knownTiles';
import { createMarks } from './marks';
import { onceEach } from './onceEach';
import { trackedIds } from './trackedIds';

/** A public read: the route never reads the session, so the CDN's copy is everyone's */
const readPublic = <S extends Parameters<typeof readAs>[1]>(
  url: string,
  schema: S,
  signal?: AbortSignal,
) => readAs(fetch(url, { signal }), schema);

/** A page of the public grid (`/api/welcome/suggestions`) */
export const readSuggestions = (search: string, signal?: AbortSignal) =>
  readPublic(
    `/api/welcome/suggestions?${search}`,
    AppWelcomeSuggestionsSchema,
    signal,
  );

const readPage = (scope: WelcomeScope, list: WelcomeList, page: number) =>
  readSuggestions(suggestionsSearch({ ...scope, list, page }));

/**
 * The viewer's layer: their states of these series (private), asked only
 * for series in their library; a new member's tiles need no read at all
 */
const statesReader =
  (marking: MarkingStoreApi) =>
  async (ids: ReadonlyArray<number>): Promise<AppWelcomeStates | null> => {
    const tracked = await trackedIds(marking);
    const asked = tracked ? ids.filter((id) => tracked.has(id)) : ids;
    if (asked.length === 0) {
      return { states: [] };
    }
    return readAs(
      fetch(`/api/me/welcome/states?ids=${asked.join(',')}`, {
        credentials: 'same-origin',
      }),
      AppWelcomeStatesSchema,
    );
  };

/**
 * The welcome's stores, one set per visit: the grids' pages, the series
 * they showed with the viewer's states, this visit's presses, and the
 * series cards read so far (they name where a series streams, so a new
 * scope reads them again)
 */
function createTileStores(scope: WelcomeScope, marking: MarkingStoreApi) {
  const known = createKnownTiles(statesReader(marking));
  const cards = onceEach((key) =>
    readPublic(`/api/welcome/series/${key}`, WelcomeCardSchema),
  );
  const grids = createGridPages(scope, {
    read: readPage,
    settle: known.getState().remember,
  });
  grids.subscribe((now, before) => {
    if (now.scope !== before.scope) {
      cards.clear();
    }
  });
  return { cards, grids, known, marks: createMarks() };
}

type TileStores = ReturnType<typeof createTileStores>;

const TilesContext = createContext<TileStores | null>(null);

function useTileStores(): TileStores {
  const stores = use(TilesContext);
  if (!stores) {
    throw new Error('Wrap the welcome in <TilesProvider>');
  }
  return stores;
}

/**
 * Scoped to `<Welcome>`, so navigating away, editing Settings or switching
 * accounts always starts clean. `scope` is where the visit starts (the
 * member's saved region and services); the services step moves it
 * (`useRescope`).
 */
export function TilesProvider({
  children,
  scope,
}: Readonly<{ children: ReactNode; scope: WelcomeScope }>) {
  const marking = useMarkingStoreApi();
  useLoadLibraryIds();
  const [stores] = useState(() => createTileStores(scope, marking));
  return <TilesContext value={stores}>{children}</TilesContext>;
}

/** The grids' store: pages, the scope, loading */
export const useGridPages = () => useTileStores().grids;

/** The scope the grids are for (searches ask in its region) */
export const useScope = () => useStore(useGridPages(), (state) => state.scope);

/** Moves the grids to a new region or set of services; resolves today's top there */
export const useRescope = () =>
  useStore(useGridPages(), (state) => state.rescope);

/** Takes a search's tiles in, with the viewer's states, before they show */
export const useRemember = () =>
  useStore(useTileStores().known, (state) => state.remember);

/** The series card, read once per series and scope */
export function usePreloadCard(): (
  seriesId: number,
) => Promise<WelcomeCard | null> {
  const { cards, grids } = useTileStores();
  return useCallback(
    (seriesId: number) =>
      cards.get(`${seriesId}?${scopeSearch(grids.getState().scope)}`),
    [cards, grids],
  );
}

type StateMap = ReadonlyMap<number, AppWelcomeState>;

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
 * Every known tile's state now: a press's until the marking store has the
 * series, then the marks' own, else the server's. The same map until one
 * of them changes, so the steps re-render only for a change they draw.
 */
function useTileStates(): StateMap {
  const marking = useMarkingStoreApi();
  const { known: knownStore, marks: marksStore } = useTileStores();
  const known = useStore(knownStore, (state) => state.known);
  const server = useStore(knownStore, (state) => state.server);
  const provisional = useStore(marksStore, (state) => state.provisional);
  const last = useRef<StateMap | null>(null);
  const read = useCallback((): StateMap => {
    const { library, series } = marking.getState();
    const ids = library.status === 'ready' ? library.ids : null;
    const states: StateMap = new Map(
      [...known.keys()].map((seriesId) => {
        const pending = provisional.get(seriesId);
        return [
          seriesId,
          pending
            ? pending.state
            : liveTileState(
                server.get(seriesId) ?? null,
                series[seriesId]?.view,
                ids,
                seriesId,
              ),
        ];
      }),
    );
    if (!last.current || !sameStates(last.current, states)) {
      last.current = states;
    }
    return last.current;
  }, [known, marking, provisional, server]);
  return useSyncExternalStore(marking.subscribe, read, read);
}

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
  markedHere: (seriesId: number) => void;
  markRemoved: () => void;
  preloadCard: (seriesId: number) => Promise<WelcomeCard | null>;
  remember: (answer: AppWelcomeSuggestions) => Promise<void>;
  rescope: ReturnType<typeof useRescope>;
  setProvisional: (seriesId: number, state: AppWelcomeState) => number;
  unmarkHere: (seriesId: number) => void;
}>;

/**
 * The steps' shared view of the series they showed and this visit's
 * presses, from the focused stores above. Prefer the focused hooks where
 * a component needs one part.
 */
export function useTiles(): Tiles {
  const { known: knownStore, marks: marksStore } = useTileStores();
  const known = useStore(knownStore, (state) => state.known);
  const remember = useRemember();
  const marks = useStore(marksStore);
  return {
    clearProvisional: marks.clearProvisional,
    known,
    markedHere: marks.markedHere,
    markRemoved: marks.markRemoved,
    preloadCard: usePreloadCard(),
    remember,
    removedAny: marks.removedAny,
    rescope: useRescope(),
    seenHere: marks.seenHere,
    setProvisional: marks.setProvisional,
    states: useTileStates(),
    unmarkHere: marks.unmarkHere,
  };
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
