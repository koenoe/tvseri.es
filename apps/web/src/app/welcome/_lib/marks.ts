import type { AppWelcomeState } from '@tvseri.es/schemas';
import { createStore } from 'zustand/vanilla';

type Provisional = Readonly<{ state: AppWelcomeState; token: number }>;

type Marks = Readonly<{
  /** A press's state until the marking store has the series' marks */
  provisional: ReadonlyMap<number, Provisional>;
  /** True once the viewer removed a pick during this welcome visit */
  removedAny: boolean;
  clearProvisional: (seriesId: number, token: number) => void;
  markRemoved: () => void;
  setProvisional: (seriesId: number, state: AppWelcomeState) => number;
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
    markRemoved: () => set({ removedAny: true }),
    provisional: new Map(),
    removedAny: false,
    setProvisional: (seriesId, state) => {
      lastToken += 1;
      const token = lastToken;
      set(({ provisional }) => ({
        provisional: new Map(provisional).set(seriesId, { state, token }),
      }));
      return token;
    },
  }));
}
