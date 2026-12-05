import { describe, expect, it, vi } from 'vitest';

import { createBulk } from './bulk';
import { createMarkingStore } from './store';
import type { ToastInput } from './toasts';

const IDS = {
  favorites: [7],
  inProgress: [3],
  watched: [7],
  watchlist: [1, 2, 4],
};

function setup(
  answer: (input: {
    op: string;
    items: ReadonlyArray<{ id: number; addedAt?: number }>;
  }) => { done: number[]; failed: number[]; firstStop?: true } | null,
) {
  const store = createMarkingStore();
  store.getState().setLibrary({ ids: IDS, status: 'ready' });
  const toasts: ToastInput[] = [];
  const bulkLibrary = vi.fn(
    (input: {
      op: string;
      items: ReadonlyArray<{ id: number; addedAt?: number }>;
    }) => {
      const data = answer(input);
      return Promise.resolve(
        data
          ? ({ data, ok: true } as const)
          : ({ error: 'failed', ok: false } as const),
      );
    },
  );
  const promptSignIn = vi.fn();
  const bulk = createBulk({
    // biome-ignore lint/suspicious/noExplicitAny: a test double of the server action
    bulkLibrary: bulkLibrary as any,
    isSignedIn: () => true,
    promptSignIn,
    store,
    toast: (toast) => toasts.push(toast),
  });
  const watchlist = () => {
    const library = store.getState().library;
    return library.status === 'ready' ? library.ids.watchlist : null;
  };
  return { bulk, bulkLibrary, store, toasts, watchlist };
}

const allDone = (input: { items: ReadonlyArray<{ id: number }> }) => ({
  done: input.items.map((item) => item.id),
  failed: [],
});

describe('bulk', () => {
  it('applies at once, sends one action, toasts the count with Undo', async () => {
    const { bulk, bulkLibrary, toasts, watchlist } = setup(allDone);
    const pending = bulk('watchlist-remove', [
      { addedAt: 100, id: 1 },
      { addedAt: 200, id: 2 },
    ]);
    expect(watchlist()).toEqual([4]);
    await expect(pending).resolves.toEqual({ done: [1, 2], failed: [] });
    expect(bulkLibrary).toHaveBeenCalledTimes(1);
    expect(bulkLibrary).toHaveBeenCalledWith({
      items: [
        { addedAt: 100, id: 1 },
        { addedAt: 200, id: 2 },
      ],
      op: 'watchlist-remove',
    });
    expect(toasts.map((toast) => toast.title)).toEqual([
      'Removed 2 series from your watchlist',
    ]);
  });

  it('Undo re-adds with the original dates, quietly, then tells the page', async () => {
    const { bulk, bulkLibrary, toasts, watchlist } = setup(allDone);
    const onUndone = vi.fn();
    await bulk('watchlist-remove', [{ addedAt: 100, id: 1 }], { onUndone });
    toasts[0]?.action?.onClick();
    await vi.waitFor(() => expect(onUndone).toHaveBeenCalled());
    expect(bulkLibrary).toHaveBeenLastCalledWith({
      items: [{ addedAt: 100, id: 1 }],
      op: 'watchlist-add',
    });
    expect(watchlist()).toEqual([1, 2, 4]);
    expect(toasts).toHaveLength(1);
  });

  it('Undo tells the page only once the undoing write has answered', async () => {
    const { bulk, bulkLibrary, toasts } = setup(allDone);
    const onUndone = vi.fn();
    await bulk('stop', [{ id: 3 }], { onUndone });
    let land: () => void = () => {};
    bulkLibrary.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          land = () => resolve({ data: { done: [3], failed: [] }, ok: true });
        }) as never,
    );

    toasts[0]?.action?.onClick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onUndone).not.toHaveBeenCalled();

    land();
    await vi.waitFor(() => expect(onUndone).toHaveBeenCalledTimes(1));
  });

  it('Stop all: every lane drops the shows at once; Undo takes the stops back as before', async () => {
    const { bulk, bulkLibrary, store, toasts } = setup(allDone);
    const stopped = () => {
      const library = store.getState().library;
      return library.status === 'ready' ? library.ids.stopped : null;
    };
    const onUndone = vi.fn();
    const pending = bulk('stop', [{ id: 3 }, { id: 5 }], { onUndone });
    expect(store.getState().stopped).toEqual({ 3: true, 5: true });
    expect(stopped()).toEqual([3, 5]);
    await pending;
    expect(toasts.map((toast) => toast.title)).toEqual(['Stopped 2 series']);
    toasts[0]?.action?.onClick();
    await vi.waitFor(() => expect(onUndone).toHaveBeenCalled());
    // no answer again, so Paused asks about them as before (not Keep)
    expect(bulkLibrary).toHaveBeenLastCalledWith({
      items: [{ id: 3 }, { id: 5 }],
      op: 'unstop',
    });
    expect(store.getState().stopped).toEqual({ 3: false, 5: false });
    expect(stopped()).toEqual([]);
  });

  it('a first stop ever through Stop all says once who sees it', async () => {
    const { bulk, toasts } = setup((input) => ({
      ...allDone(input),
      firstStop: true,
    }));
    await bulk('stop', [{ id: 3 }]);
    expect(toasts[0]).toMatchObject({
      note: 'Members see Stopped on your profile.',
      title: 'Stopped 1 series',
    });
  });

  it('rolls back the shows that failed and offers Try again', async () => {
    const { bulk, bulkLibrary, toasts, watchlist } = setup((input) => ({
      done: [1],
      failed: input.items.map((item) => item.id).filter((id) => id !== 1),
    }));
    const result = await bulk('watchlist-remove', [
      { id: 1 },
      { id: 2 },
      { id: 4 },
    ]);
    expect(result).toEqual({ done: [1], failed: [2, 4] });
    expect(watchlist()).toEqual([2, 4]);
    expect(toasts[0]).toMatchObject({
      action: { label: 'Try again' },
      title: '2 couldn’t be removed',
      tone: 'error',
    });
    toasts[0]?.action?.onClick();
    await vi.waitFor(() => expect(bulkLibrary).toHaveBeenCalledTimes(2));
    expect(bulkLibrary).toHaveBeenLastCalledWith({
      items: [{ id: 2 }, { id: 4 }],
      op: 'watchlist-remove',
    });
  });

  it('puts everything back when the action fails outright', async () => {
    const { bulk, toasts, watchlist } = setup(() => null);
    const result = await bulk('watchlist-remove', [{ id: 1 }, { id: 2 }]);
    expect(result).toEqual({ done: [], failed: [1, 2] });
    expect(watchlist()).toEqual([1, 2, 4]);
    expect(toasts[0]?.tone).toBe('error');
  });

  it('names every op', async () => {
    const { bulk, toasts } = setup(allDone);
    await bulk('favourites-add', [{ id: 1 }, { id: 2 }]);
    await bulk('favourites-remove', [{ id: 7 }]);
    await bulk('stop', [{ id: 3 }, { id: 5 }, { id: 6 }]);
    await bulk('resume', [{ id: 3 }]);
    expect(toasts.map((toast) => toast.title)).toEqual([
      'Added 2 series to your favourites',
      'Removed 1 series from your favourites',
      'Stopped 3 series',
      'Watching 1 series again',
    ]);
  });

  it('an add skips shows already on the list: no write, no Undo, no rollback', async () => {
    const { bulk, bulkLibrary, store, toasts } = setup(allDone);
    const favourites = () => {
      const library = store.getState().library;
      return library.status === 'ready' ? library.ids.favorites : null;
    };
    const onApply = vi.fn();
    const result = await bulk('favourites-add', [{ id: 7 }, { id: 8 }], {
      onApply,
    });
    expect(onApply).toHaveBeenCalledWith([8]);
    expect(bulkLibrary).toHaveBeenCalledWith({
      items: [{ id: 8 }],
      op: 'favourites-add',
    });
    expect(result).toEqual({ done: [8], failed: [] });
    expect(toasts[0]?.title).toBe('Added 1 series to your favourites');
    toasts[0]?.action?.onClick();
    await vi.waitFor(() => expect(bulkLibrary).toHaveBeenCalledTimes(2));
    expect(bulkLibrary).toHaveBeenLastCalledWith({
      items: [{ id: 8 }],
      op: 'favourites-remove',
    });
    await vi.waitFor(() => expect(favourites()).toEqual([7]));
  });

  it('a failed add leaves the shows that were already on the list alone', async () => {
    const { bulk, store } = setup(() => null);
    const result = await bulk('favourites-add', [{ id: 7 }, { id: 8 }]);
    const library = store.getState().library;
    expect(library.status === 'ready' && library.ids.favorites).toEqual([7]);
    expect(result).toEqual({ done: [], failed: [8] });
  });

  it('an add of shows all on the list already writes nothing and says so', async () => {
    const { bulk, bulkLibrary, toasts } = setup(allDone);
    const result = await bulk('watchlist-add', [{ id: 1 }, { id: 2 }]);
    expect(bulkLibrary).not.toHaveBeenCalled();
    expect(result).toEqual({ done: [], failed: [] });
    expect(toasts.map((toast) => toast.title)).toEqual([
      'Already on your watchlist',
    ]);
  });

  it('tells the caller what it applied and what it took back, Try again too', async () => {
    let answers = [
      { done: [8], failed: [9] },
      { done: [], failed: [9] },
    ];
    const { bulk, toasts } = setup(() => {
      const [answer, ...rest] = answers;
      answers = rest;
      return answer ?? null;
    });
    const onApply = vi.fn();
    const onRollBack = vi.fn();
    await bulk('favourites-add', [{ id: 8 }, { id: 9 }], {
      onApply,
      onRollBack,
    });
    expect(onApply).toHaveBeenLastCalledWith([8, 9]);
    expect(onRollBack).toHaveBeenLastCalledWith([9]);
    toasts[0]?.action?.onClick();
    await vi.waitFor(() => expect(onRollBack).toHaveBeenCalledTimes(2));
    expect(onApply).toHaveBeenLastCalledWith([9]);
    expect(onRollBack).toHaveBeenLastCalledWith([9]);
  });

  it('takes it all back when the action fails outright; signed out applies nothing', async () => {
    const { bulk } = setup(() => null);
    const onApply = vi.fn();
    const onRollBack = vi.fn();
    await bulk('favourites-add', [{ id: 8 }], { onApply, onRollBack });
    expect(onRollBack).toHaveBeenCalledWith([8]);

    const signedOut = createBulk({
      bulkLibrary: vi.fn(),
      isSignedIn: () => false,
      promptSignIn: vi.fn(),
      store: createMarkingStore(),
      toast: vi.fn(),
    });
    onApply.mockClear();
    onRollBack.mockClear();
    await signedOut('favourites-add', [{ id: 8 }], { onApply, onRollBack });
    expect(onApply).not.toHaveBeenCalled();
    expect(onRollBack).not.toHaveBeenCalled();
  });
});
