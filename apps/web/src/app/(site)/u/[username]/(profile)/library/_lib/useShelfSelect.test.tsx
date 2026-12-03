// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { createBulk } from '@/lib/marking/bulk';
import { createMarkingStore } from '@/lib/marking/store';
import type { TileView } from '@/lib/profile/tileView';
import { useShelfCounts } from '../../_lib/shelfCounts';
import useShelfSelect from './useShelfSelect';

type Answer = Readonly<{ done: number[]; failed: number[] }>;

const server = vi.hoisted(() => ({
  answer: (_ids: ReadonlyArray<number>): Answer | null => null,
  bulkLibrary: vi.fn(),
  /** The viewer's library before each test: 7 is a favourite already */
  reset: (): void => undefined,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('@/lib/marking/useBulk', async () => {
  const store = createMarkingStore();
  server.reset = () =>
    store.getState().setLibrary({
      ids: {
        favorites: [7],
        inProgress: [],
        watched: [7, 8, 9],
        watchlist: [],
      },
      status: 'ready',
    });
  const bulk = createBulk({
    bulkLibrary: (input) => {
      server.bulkLibrary(input);
      const data = server.answer(input.items.map((item) => item.id));
      return Promise.resolve(
        data ? { data, ok: true } : { error: 'failed', ok: false },
      );
    },
    isSignedIn: () => true,
    promptSignIn: () => undefined,
    store,
    toast: () => undefined,
  });
  return { default: () => bulk };
});

const COUNTS = {
  all: 3,
  favourites: 1,
  finished: 3,
  stopped: 0,
  watching: 0,
  watchlist: 0,
};

/** A Finished tile: its date is the day it was finished */
const tile = (id: number, favourite: boolean) =>
  ({
    addedAt: 1_000 + id,
    id,
    on: { favourite },
  }) as unknown as TileView;

function setup(username: string) {
  server.reset();
  const tiles = [tile(7, true), tile(8, false), tile(9, false)];
  return renderHook(() => ({
    counts: useShelfCounts(username, COUNTS),
    select: useShelfSelect({
      comeBack: () => undefined,
      leaveShelf: () => undefined,
      owner: true,
      shelf: 'finished',
      tiles,
      username,
    }),
  }));
}

const pickAll = (select: ReturnType<typeof useShelfSelect>) => {
  const state = select.selection.getState();
  state.start();
  for (const id of [7, 8, 9]) {
    state.toggle(id);
  }
};

describe('useShelfSelect: Finished’s Add to favourites', () => {
  it('writes only the shows not yet favourited, without the finished date', async () => {
    server.answer = (ids) => ({ done: [...ids], failed: [] });
    const { result } = setup('piper');
    pickAll(result.current.select);
    await act(() => result.current.select.act());
    expect(server.bulkLibrary).toHaveBeenLastCalledWith({
      items: [{ id: 8 }, { id: 9 }],
      op: 'favourites-add',
    });
    expect(result.current.counts?.favourites).toBe(3);
  });

  it('takes the count back for the shows whose write failed', async () => {
    server.answer = () => ({ done: [8], failed: [9] });
    const { result } = setup('jonas');
    pickAll(result.current.select);
    await act(() => result.current.select.act());
    expect(result.current.counts?.favourites).toBe(2);
  });
});

describe('useShelfSelect: long press', () => {
  const select = (shelf: 'all' | 'finished', owner: boolean) =>
    renderHook(() =>
      useShelfSelect({
        comeBack: () => undefined,
        leaveShelf: () => undefined,
        owner,
        shelf,
        tiles: [tile(7, false)],
        username: 'someone',
      }),
    ).result.current;

  it('starts select mode only where Select has an action: All has none, so a touch screen could not leave it', () => {
    expect(select('all', true).context.longPress).toBeNull();
    expect(select('finished', false).context.longPress).toBeNull();
    const finished = select('finished', true);
    act(() => finished.context.longPress?.(7));
    expect(finished.selection.getState().selecting).toBe(true);
  });
});
