import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { flush, SERIES, setup } from '../testing/commandsHarness';

describe('toggleList', () => {
  it('never saves a started show to the watchlist, and says why', async () => {
    const t = setup();
    t.commands.toggleList(SERIES, 'watchlist');
    await flush();
    expect(t.actions.setInList).not.toHaveBeenCalled();
    expect(t.toasts.at(-1)?.title).toBe('You’ve already started this series');
    expect(t.view().status?.isWatchlisted).toBe(false);
  });

  it('announces a save with Undo when given the title', async () => {
    const t = setup({ watched: [] });
    t.commands.toggleList(SERIES, 'watchlist', 'The Bear');
    await flush();
    expect(t.actions.setInList).toHaveBeenLastCalledWith({
      list: 'watchlist',
      seriesId: SERIES,
      value: true,
    });
    const toast = t.toasts.at(-1);
    expect(toast?.title).toBe('Added The Bear to your watchlist');
    toast?.action?.onClick();
    await flush();
    expect(t.actions.setInList).toHaveBeenLastCalledWith({
      list: 'watchlist',
      seriesId: SERIES,
      value: false,
    });
  });

  // The welcome's Watchlist answer: its Undo puts back where it was picked
  it('runs what the next Undo also puts back (`onNextUndo`) with the toast’s Undo', async () => {
    const t = setup({ watched: [] });
    const putBack = vi.fn();
    t.commands.toggleList(SERIES, 'watchlist', 'The Bear');
    t.commands.onNextUndo(SERIES, putBack);
    await flush();
    expect(putBack).not.toHaveBeenCalled();
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(putBack).toHaveBeenCalledTimes(1);
  });

  it('says a finished show is already seen', async () => {
    const t = setup();
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [], watched: [SERIES], watchlist: [] },
      status: 'ready',
    });
    t.commands.toggleList(SERIES, 'watchlist');
    await flush();
    expect(t.actions.setInList).not.toHaveBeenCalled();
    expect(t.toasts.at(-1)?.title).toBe('You’ve already seen this series');
  });

  it('saves a show nothing of which is watched', async () => {
    const t = setup({ watched: [] });
    t.commands.toggleList(SERIES, 'watchlist');
    await flush();
    expect(t.actions.setInList).toHaveBeenCalledWith({
      list: 'watchlist',
      seriesId: SERIES,
      value: true,
    });
  });

  it('flips the heart optimistically', async () => {
    const t = setup();
    t.commands.toggleList(SERIES, 'favorites');
    expect(t.view().status?.isFavorited).toBe(true);
    await flush();
    expect(t.actions.setInList).toHaveBeenCalledWith({
      list: 'favorites',
      seriesId: SERIES,
      value: true,
    });
  });
});

describe('the library ids after a write', () => {
  it('stay the same object when the show keeps its lists, so no reader re-renders', async () => {
    const t = setup();
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [SERIES], watched: [], watchlist: [] },
      status: 'ready',
    });
    const before = t.store.getState().library;
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeDefined();
    expect(t.store.getState().library).toBe(before);
  });

  it('a list toggle adds the show in the API order and a refusal takes it out again', async () => {
    const t = setup();
    t.store.getState().setLibrary({
      ids: {
        favorites: [1, SERIES + 1],
        inProgress: [],
        watched: [],
        watchlist: [],
      },
      status: 'ready',
    });
    t.actions.setInList.mockReturnValueOnce(
      Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    t.commands.toggleList(SERIES, 'favorites');
    expect(t.store.getState().library).toMatchObject({
      ids: { favorites: [1, SERIES, SERIES + 1] },
    });
    await flush();
    expect(t.store.getState().library).toMatchObject({
      ids: { favorites: [1, SERIES + 1] },
    });
  });
});

describe('a list toggle on a show the store has not seeded', () => {
  const OTHER = 990004;

  it('takes the show out again and says so when the action throws', async () => {
    const t = setup();
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [], watched: [], watchlist: [] },
      status: 'ready',
    });
    t.actions.setInList.mockImplementationOnce(() =>
      Promise.reject(new Error('Failed to fetch')),
    );
    t.commands.toggleList(OTHER, 'favorites');
    expect(t.store.getState().library).toMatchObject({
      ids: { favorites: [OTHER] },
    });
    await flush();
    expect(t.store.getState().library).toMatchObject({
      ids: { favorites: [] },
    });
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });
});
