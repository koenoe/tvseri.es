import {
  type AppWelcomeState,
  type AppWelcomeStates,
  type AppWelcomeSuggestions,
  type AppWelcomeTile,
  SERIES_STATES_MAX_IDS,
} from '@tvseri.es/schemas';
import { createStore } from 'zustand/vanilla';

type KnownTiles = Readonly<{
  /** Every tile a grid or a search has shown, by series id */
  known: ReadonlyMap<number, AppWelcomeTile>;
  /** Each known tile's state as the server worded it (the viewer's layer) */
  server: ReadonlyMap<number, AppWelcomeState>;
  /** Takes an answer's tiles in, with the viewer's states for the new ones */
  remember: (answer: AppWelcomeSuggestions) => Promise<void>;
}>;

/** The viewer's states for these ids; null when they couldn't be read */
type ReadStates = (
  ids: ReadonlyArray<number>,
) => Promise<AppWelcomeStates | null>;

const chunks = (ids: ReadonlyArray<number>) =>
  Array.from(
    { length: Math.ceil(ids.length / SERIES_STATES_MAX_IDS) },
    (_, i) =>
      ids.slice(i * SERIES_STATES_MAX_IDS, (i + 1) * SERIES_STATES_MAX_IDS),
  );

/**
 * The series the welcome has shown and the viewer's state of each: the
 * public grid's tiles carry none, so the states route layers them on. A
 * tile and its state arrive together; a failed read leaves it unpicked.
 */
export function createKnownTiles(readStates: ReadStates) {
  return createStore<KnownTiles>()((set, get) => ({
    known: new Map(),
    remember: async (answer) => {
      const fresh = answer.items.filter(
        (tile) => !get().server.has(tile.seriesId),
      );
      const ids = [...new Set(fresh.map((tile) => tile.seriesId))];
      if (ids.length === 0) {
        return;
      }
      const read = await Promise.all(chunks(ids).map(readStates));
      const worded = new Map(
        read.flatMap((part) =>
          (part?.states ?? []).map(({ seriesId, state }) => [seriesId, state]),
        ),
      );
      set(({ known, server }) => {
        const nextKnown = new Map(known);
        const nextServer = new Map(server);
        for (const tile of fresh) {
          // the first answer's words stand; the marking store words it after a mark
          if (!nextKnown.has(tile.seriesId)) {
            nextKnown.set(tile.seriesId, tile);
          }
          if (!nextServer.has(tile.seriesId)) {
            nextServer.set(tile.seriesId, worded.get(tile.seriesId) ?? null);
          }
        }
        return { known: nextKnown, server: nextServer };
      });
    },
    server: new Map(),
  }));
}
