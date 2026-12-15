import type { AppWelcomeState } from '@tvseri.es/schemas';
import { createStore } from 'zustand/vanilla';

type Provisional = Readonly<{ state: AppWelcomeState; token: number }>;

type Marks = Readonly<{
  /** A press's state until the marking store has the series' marks */
  provisional: ReadonlyMap<number, Provisional>;
  /** Series marked in the watched step: they count there, not on Watching */
  seenHere: ReadonlySet<number>;
  /** True once the viewer removed a pick during this welcome visit */
  removedAny: boolean;
  clearProvisional: (seriesId: number, token: number) => void;
  markedHere: (seriesId: number) => void;
  markRemoved: () => void;
  setProvisional: (seriesId: number, state: AppWelcomeState) => number;
  unmarkHere: (seriesId: number) => void;
}>;

/** What this welcome visit's presses did, before and beside the marking store */
export function createMarks() {
  let lastToken = 0;
  return createStore<Marks>()((set) => ({
    clearProvisional: (seriesId, token) =>
      set((marks) => {
        if (marks.provisional.get(seriesId)?.token !== token) {
          return marks;
        }
        const next = new Map(marks.provisional);
        next.delete(seriesId);
        return { provisional: next };
      }),
    markedHere: (seriesId) =>
      set((marks) =>
        marks.seenHere.has(seriesId)
          ? marks
          : { seenHere: new Set(marks.seenHere).add(seriesId) },
      ),
    markRemoved: () => set({ removedAny: true }),
    provisional: new Map(),
    removedAny: false,
    seenHere: new Set(),
    setProvisional: (seriesId, state) => {
      lastToken += 1;
      const token = lastToken;
      set(({ provisional }) => ({
        provisional: new Map(provisional).set(seriesId, { state, token }),
      }));
      return token;
    },
    unmarkHere: (seriesId) =>
      set((marks) => {
        if (!marks.seenHere.has(seriesId)) {
          return marks;
        }
        const next = new Set(marks.seenHere);
        next.delete(seriesId);
        return { seenHere: next };
      }),
  }));
}
