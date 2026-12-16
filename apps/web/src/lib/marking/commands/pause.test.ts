import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { isStoppedHere } from '../stop';
import { failed, flush, NOW, SERIES, setup } from '../testing/commandsHarness';

describe('Stopped: a pref, the show stays yours', () => {
  const LIBRARY = {
    favorites: [],
    inProgress: [SERIES],
    watched: [],
    watchlist: [],
  };
  const stopped = (t: ReturnType<typeof setup>) =>
    isStoppedHere(t.store.getState(), SERIES);

  it('stops at once, writes the pref, says where with Undo, which puts the prefs back', async () => {
    const t = setup();
    t.store.getState().setLibrary({ ids: LIBRARY, status: 'ready' });
    const done = t.commands.stop(SERIES, 'The Bear');
    expect(stopped(t)).toBe(true);
    // the Remote reads its place at once: the last watch
    expect(t.view().prefs).toMatchObject({
      paused: 'stop',
      stoppedAt: { at: NOW, code: 'S03E01' },
    });
    await expect(done).resolves.toBe(true);
    expect(t.actions.updateSeriesPrefs).toHaveBeenCalledWith(SERIES, {
      paused: 'stop',
    });
    expect(t.store.getState().library).toEqual({
      ids: { ...LIBRARY, stopped: [SERIES] },
      status: 'ready',
    });
    expect(t.toasts).toEqual([
      expect.objectContaining({ title: 'Stopped The Bear at S03E01' }),
    ]);
    expect(t.toasts[0]).not.toHaveProperty('note');

    t.toasts[0]?.action?.onClick();
    expect(stopped(t)).toBe(false);
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: null,
    });
    expect(t.store.getState().library).toMatchObject({
      ids: { stopped: [] },
    });
  });

  it('Undo puts back the wait the stop ended', async () => {
    const t = setup();
    t.store.getState().correct(SERIES, [
      {
        kind: 'prefs',
        patch: { waitSeason: { at: 1, season: 3, until: '2026-12-18' } },
      },
    ]);
    await t.commands.stop(SERIES, 'The Bear');
    expect(t.view().prefs?.waitSeason).toBeNull();
    t.toasts[0]?.action?.onClick();
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: null,
      waitSeason: 3,
    });
  });

  it('Watching again is Keep, at once and quietly; the place stays', async () => {
    const t = setup();
    await t.commands.stop(SERIES, 'The Bear');
    const done = t.commands.resume(SERIES);
    expect(stopped(t)).toBe(false);
    await expect(done).resolves.toBe(true);
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: 'keep',
    });
    expect(t.toasts).toHaveLength(1);
  });

  it('keeps the stop when a page read before it lands (an old payload on Back)', async () => {
    const t = setup();
    const answer = t.actions.updateSeriesPrefs.getMockImplementation();
    if (!answer) {
      throw new Error('the harness answers prefs writes');
    }
    t.actions.updateSeriesPrefs.mockImplementationOnce(async (...args) => ({
      ...(await answer(...args)),
      at: NOW + 5,
    }));
    await t.commands.stop(SERIES, 'The Bear');
    // read at NOW + 1, before the stop was written at NOW + 5
    t.store.getState().seed(
      {
        fetchedAt: NOW + 1,
        over: false,
        seasons: [{ airedEpisodeCount: 10, episodeCount: 10, seasonNumber: 3 }],
        seriesId: SERIES,
        status: {
          isFavorited: false,
          isWatchlisted: false,
          prefs: {
            firstTrackingAnsweredAt: null,
            neverAskBefore: false,
            paused: null,
            skipped: [],
          },
        },
        watched: [],
      },
      'before the stop',
    );
    expect(t.view().prefs?.paused).toBe('stop');
  });

  it('works on a show the store hasn’t seeded (a Paused row)', async () => {
    const OTHER = 990009;
    const t = setup();
    await expect(t.commands.stop(OTHER, 'Dark')).resolves.toBe(true);
    expect(t.store.getState().stopped[OTHER]).toBe(true);
    expect(t.toasts.at(-1)?.title).toBe('Stopped Dark at S03E01');
  });

  it('rolls back and says so when the API refuses', async () => {
    const t = setup();
    t.actions.updateSeriesPrefs.mockImplementationOnce(failed);
    await expect(t.commands.stop(SERIES, 'The Bear')).resolves.toBe(false);
    expect(stopped(t)).toBe(false);
    expect(t.store.getState().stopped[SERIES]).toBeUndefined();
    expect(t.view().prefs?.paused).toBeNull();
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });

  it('rolls back and says so when the action throws (network, a new deployment)', async () => {
    const t = setup();
    t.actions.updateSeriesPrefs.mockImplementationOnce(() =>
      Promise.reject(new Error('Failed to fetch')),
    );
    await expect(t.commands.stop(SERIES, 'The Bear')).resolves.toBe(false);
    expect(t.store.getState().stopped[SERIES]).toBeUndefined();
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });

  it('asks a signed-out visitor to sign in', async () => {
    const t = setup({ signedIn: false });
    await expect(t.commands.stop(SERIES, 'The Bear')).resolves.toBe(false);
    expect(t.promptSignIn).toHaveBeenCalled();
    expect(t.actions.updateSeriesPrefs).not.toHaveBeenCalled();
  });
});

describe('Snoozed: set aside for 3 months, with Undo', () => {
  // NOW is Nov 12, 2026: 90 days on is Feb 10, 2027
  const BACK = NOW + 90 * 86_400_000;

  it('snoozes at once, writes the pref, says when it is back, and Undo puts the prefs back', async () => {
    const t = setup();
    const onUndone = vi.fn();
    const done = t.commands.snooze(SERIES, 'The Bear', { onUndone });
    expect(t.view().prefs).toMatchObject({
      paused: 'snooze',
      snoozedUntil: BACK,
    });
    await expect(done).resolves.toBe(true);
    expect(t.actions.updateSeriesPrefs).toHaveBeenCalledWith(SERIES, {
      paused: 'snooze',
    });
    expect(t.toasts).toEqual([
      expect.objectContaining({ title: 'Snoozed The Bear · back Feb 10' }),
    ]);

    t.toasts[0]?.action?.onClick();
    expect(t.view().prefs).toMatchObject({ paused: null, snoozedUntil: null });
    await flush();
    expect(onUndone).toHaveBeenCalled();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: null,
    });
  });

  it('Undo tells the page only once the write that undid the snooze has landed', async () => {
    const t = setup();
    const onUndone = vi.fn();
    await t.commands.snooze(SERIES, 'The Bear', { onUndone });
    let land: () => void = () => {};
    t.actions.updateSeriesPrefs.mockImplementationOnce(
      (_id: number, patch: Readonly<{ paused?: string | null }>) =>
        new Promise((resolve) => {
          land = () =>
            resolve({
              data: {
                firstTrackingAnsweredAt: null,
                neverAskBefore: false,
                paused: patch.paused ?? null,
                pausedAt: null,
                skipped: [],
              },
              ok: true,
            } as never);
        }),
    );

    t.toasts[0]?.action?.onClick();
    await flush();
    expect(onUndone).not.toHaveBeenCalled();

    land();
    await vi.waitFor(() => expect(onUndone).toHaveBeenCalledTimes(1));
  });

  it('Undo that the API refuses does not tell the page, and shows the error toast', async () => {
    const t = setup();
    const onUndone = vi.fn();
    const onUndo = vi.fn();
    const onUndoFailed = vi.fn();
    await t.commands.snooze(SERIES, 'The Bear', {
      onUndo,
      onUndoFailed,
      onUndone,
    });
    t.actions.updateSeriesPrefs.mockImplementationOnce(failed);

    t.toasts[0]?.action?.onClick();
    expect(onUndo).toHaveBeenCalledTimes(1);
    await flush();

    expect(onUndone).not.toHaveBeenCalled();
    expect(onUndoFailed).toHaveBeenCalledTimes(1);
    expect(t.toasts.at(-1)?.tone).toBe('error');
  });

  it('Back to watching ends it as Keep, at once and quietly', async () => {
    const t = setup();
    await t.commands.snooze(SERIES, 'The Bear');
    await expect(t.commands.resume(SERIES)).resolves.toBe(true);
    expect(t.view().prefs).toMatchObject({
      paused: 'keep',
      snoozedUntil: null,
    });
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: 'keep',
    });
    expect(t.toasts).toHaveLength(1);
  });

  it('rolls back with the error toast when the API refuses', async () => {
    const t = setup();
    t.actions.updateSeriesPrefs.mockImplementationOnce(failed);
    await expect(t.commands.snooze(SERIES, 'The Bear')).resolves.toBe(false);
    expect(t.view().prefs?.paused).toBeNull();
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });
});
