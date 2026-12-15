import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';

import type { LibraryState } from '@/lib/marking/store';

import { trackedIds } from './trackedIds';

const IDS = {
  favorites: [1],
  inProgress: [2],
  started: [3],
  stopped: [4],
  upToDate: [5],
  watched: [5, 6],
  watchlist: [7],
};

const storeWith = (library: LibraryState) =>
  createStore<{ library: LibraryState }>()(() => ({ library }));

describe('trackedIds', () => {
  it('every series in a list, favourites alone not (they have no state)', async () => {
    const store = storeWith({ ids: IDS, status: 'ready' });
    expect([...((await trackedIds(store)) ?? [])].sort()).toEqual([
      2, 3, 4, 5, 6, 7,
    ]);
  });

  it('waits for a library that is still loading', async () => {
    const store = storeWith({ status: 'loading' });
    const pending = trackedIds(store);
    store.setState({ library: { ids: IDS, status: 'ready' } });
    expect((await pending)?.has(7)).toBe(true);
  });

  it.each(['error', 'signed-out'] as const)(
    'a library that is %s says nothing: ask every series',
    async (status) => {
      expect(await trackedIds(storeWith({ status }))).toBeNull();
    },
  );

  it('gives up on a library that never comes, so the grid still shows', async () => {
    vi.useFakeTimers();
    const pending = trackedIds(storeWith({ status: 'idle' }));
    vi.advanceTimersByTime(2000);
    expect(await pending).toBeNull();
    vi.useRealTimers();
  });
});
