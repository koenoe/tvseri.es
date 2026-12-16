import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { isStoppedHere } from '../stop';
import { failed, flush, NOW, SERIES, setup } from '../testing/commandsHarness';

describe('the library lists follow a mark', () => {
  const ids = (inProgress: number[], watched: number[]) => ({
    favorites: [],
    inProgress,
    watched,
    watchlist: [],
  });

  it('the last open episode moves a series that is over to Finished, and its unmark moves it back', async () => {
    const t = setup({
      over: true,
      seasons: [{ airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 }],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    t.store.getState().setLibrary({ ids: ids([SERIES], []), status: 'ready' });
    const last = { episodeNumber: 2, seasonNumber: 1 };
    t.commands.toggleEpisode(SERIES, last);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: ids([], [SERIES]),
      status: 'ready',
    });
    t.commands.toggleEpisode(SERIES, last);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: ids([SERIES], []),
      status: 'ready',
    });
  });

  it('the last open episode of a series still running moves it to Up to date, and its unmark moves it back', async () => {
    const t = setup({
      seasons: [{ airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 }],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    t.store.getState().setLibrary({ ids: ids([SERIES], []), status: 'ready' });
    const last = { episodeNumber: 2, seasonNumber: 1 };
    t.commands.toggleEpisode(SERIES, last);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: { ...ids([], [SERIES]), upToDate: [SERIES] },
      status: 'ready',
    });
    t.commands.toggleEpisode(SERIES, last);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: { ...ids([SERIES], []), upToDate: [] },
      status: 'ready',
    });
  });

  it('a failed mark that saved part of it still starts the show', async () => {
    const t = setup({ watched: [] });
    t.store.getState().setLibrary({ ids: ids([], []), status: 'ready' });
    t.actions.markScope.mockImplementationOnce(
      () =>
        Promise.resolve({
          error: 'failed',
          ok: false,
          partial: {
            watched: [
              {
                episodeNumber: 1,
                runtime: 30,
                seasonNumber: 1,
                watchedAt: NOW,
              },
            ],
          },
        }) as never,
    );
    t.commands.toggleScope(SERIES, 1);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: ids([SERIES], []),
      status: 'ready',
    });
  });
});

describe('starting a show takes it off the watchlist at once', () => {
  const onWatchlist = () => {
    const t = setup({ watched: [], watchlisted: true });
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [], watched: [], watchlist: [SERIES] },
      status: 'ready',
    });
    return t;
  };
  const watchlistIds = (t: ReturnType<typeof setup>) => {
    const { library } = t.store.getState();
    return library.status === 'ready' ? library.ids.watchlist : null;
  };

  it('the first regular episode parks it, and the library follows when saved', async () => {
    const t = onWatchlist();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 1 });
    expect(t.view().status?.isWatchlisted).toBe(false);
    await flush();
    expect(watchlistIds(t)).toEqual([]);
    expect(t.store.getState().library).toMatchObject({
      ids: { inProgress: [SERIES] },
    });
  });

  it('a failed save puts it back', async () => {
    const t = onWatchlist();
    t.actions.markEpisodes.mockImplementationOnce(failed);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 1 });
    expect(t.view().status?.isWatchlisted).toBe(false);
    await flush();
    expect(t.view().status?.isWatchlisted).toBe(true);
    expect(watchlistIds(t)).toEqual([SERIES]);
  });

  it('Undo back to nothing watched puts it back, as the API does', async () => {
    const t = onWatchlist();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 1 });
    await flush();
    expect(watchlistIds(t)).toEqual([]);
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.view().status?.isWatchlisted).toBe(true);
    expect(watchlistIds(t)).toEqual([SERIES]);
  });

  it('a special keeps it on the watchlist', async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 0 },
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
      ],
      watched: [],
      watchlisted: true,
    });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 0 });
    await flush();
    expect(t.view().status?.isWatchlisted).toBe(true);
  });

  it('a show with only specials watched can go on the watchlist', async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 0 },
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
      ],
      watched: [{ episodeNumber: 1, seasonNumber: 0, watchedAt: 500 }],
    });
    t.commands.toggleList(SERIES, 'watchlist');
    await flush();
    expect(t.actions.setInList).toHaveBeenCalledWith({
      list: 'watchlist',
      seriesId: SERIES,
      value: true,
    });
  });
});

describe('watching a stopped show ends the stop at once', () => {
  const stoppedHere = async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 0 },
        { airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 1 },
      ],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    await t.commands.stop(SERIES, 'The Bear');
    return t;
  };
  const stopped = (t: ReturnType<typeof setup>) =>
    isStoppedHere(t.store.getState(), SERIES);

  it('a mark ends it before the API answers, as Keep, and its toast says so', async () => {
    const t = await stoppedHere();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 1 });
    expect(stopped(t)).toBe(false);
    expect(t.view().prefs?.paused).toBe('keep');
    expect(t.toasts.at(-1)?.title).toMatch(/ · Watching again$/);
    await flush();
    expect(stopped(t)).toBe(false);
  });

  it('a whole-season mark and Seen it end it too', async () => {
    const t = await stoppedHere();
    t.commands.toggleScope(SERIES, 1);
    expect(stopped(t)).toBe(false);
    const seen = await stoppedHere();
    seen.commands.markSeen(SERIES, 'The Bear');
    expect(stopped(seen)).toBe(false);
  });

  // A scope mark settles on what the server saved (`asSaved`), which once
  // dropped the Keep it added too: the stop came back after the save (16 Dec)
  it('a whole-season mark still ends it once the save lands', async () => {
    const t = await stoppedHere();
    t.commands.toggleScope(SERIES, 1);
    await flush();
    expect(stopped(t)).toBe(false);
    expect(t.view().prefs?.paused).toBe('keep');
  });

  it('a failed save stops it again', async () => {
    const t = await stoppedHere();
    t.actions.markEpisodes.mockImplementationOnce(failed);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 1 });
    await flush();
    expect(stopped(t)).toBe(true);
  });

  it('a special leaves it stopped, and says nothing of it', async () => {
    const t = await stoppedHere();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 0 });
    expect(stopped(t)).toBe(true);
    expect(t.toasts.at(-1)?.title).not.toMatch(/Watching again/);
    await flush();
    expect(stopped(t)).toBe(true);
  });

  it('an unmark or Undo putting marks back leave it stopped', async () => {
    const t = await stoppedHere();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 1 });
    await flush();
    expect(stopped(t)).toBe(true);
    // Undo of the unmark puts S01E01 back
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.view().watched.S01E01).toBeDefined();
    expect(stopped(t)).toBe(true);
  });

  it('Undo of the mark that ended it stops it again, at the same place', async () => {
    const t = await stoppedHere();
    const place = t.view().prefs?.stoppedAt;
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 1 });
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.view().watched.S01E02).toBeUndefined();
    expect(stopped(t)).toBe(true);
    expect(t.view().prefs?.stoppedAt).toEqual(place);
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: 'stop',
    });
  });
});
