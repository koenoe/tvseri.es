import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { flush, SERIES, setup } from '../testing/commandsHarness';

describe('Not this show: the unmark toast of what a sync wrote (HS States 4)', () => {
  const TAG = 'netflix-sync:7f9c2c1e-5b8a-4d3e-9f10-2a6b8c4d5e6f';
  const synced = () =>
    setup({
      watched: [
        {
          episodeNumber: 1,
          importId: TAG,
          seasonNumber: 3,
          source: 'netflix-sync',
          watchedAt: 1000,
        },
        { episodeNumber: 3, seasonNumber: 3, watchedAt: 2000 },
      ],
    });

  it('offers Wrong series beside Undo when the unmarked episodes came from a sync', async () => {
    const t = synced();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 3 });
    await flush();
    const toast = t.toasts.at(-1);
    expect(toast?.action?.label).toBe('Undo');
    expect(toast?.secondaryAction?.label).toBe('Wrong series');
  });

  it('a mark made here gets today’s toast, nothing more', async () => {
    const t = synced();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 3, seasonNumber: 3 });
    await flush();
    expect(t.toasts.at(-1)?.secondaryAction).toBeUndefined();
  });

  it('remembers it for that service, then the toast says so in place, with Undo that forgets it', async () => {
    const t = synced();
    t.commands.paintRun(
      SERIES,
      [
        { episodeNumber: 1, seasonNumber: 3 },
        { episodeNumber: 3, seasonNumber: 3 },
      ],
      'unmark',
    );
    await flush();
    const offer = t.toasts.at(-1)?.secondaryAction;
    expect(offer?.stays).toBe(true);
    offer?.onClick();
    await flush();
    expect(t.actions.rememberNotThisShow).toHaveBeenCalledWith({
      seriesId: SERIES,
      service: 'netflix',
    });
    const done = t.toasts.at(-1);
    expect(done?.title).toBe('Netflix won’t match “Task” to Task (2025) again');
    expect(done?.action?.label).toBe('Undo');
    done?.action?.onClick();
    await flush();
    expect(t.actions.forgetNotThisShow).toHaveBeenCalledWith({
      seriesId: SERIES,
      service: 'netflix',
      title: 'task',
    });
  });

  it('no title to remember: a quiet line, not an error', async () => {
    const t = synced();
    t.actions.rememberNotThisShow.mockImplementationOnce(() =>
      Promise.resolve({ error: 'not-found', ok: false }),
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 3 });
    await flush();
    t.toasts.at(-1)?.secondaryAction?.onClick();
    await flush();
    expect(t.toasts.at(-1)).toEqual({
      title: 'Netflix has no title to remember for this series',
    });
  });

  it('a dropped connection says so, as every other mark does', async () => {
    const t = synced();
    t.actions.rememberNotThisShow.mockImplementationOnce(() =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 3 });
    await flush();
    t.toasts.at(-1)?.secondaryAction?.onClick();
    await flush();
    expect(t.toasts.at(-1)).toMatchObject({ tone: 'error' });
  });

  it('Undo that fails to forget says so too', async () => {
    const t = synced();
    t.actions.forgetNotThisShow.mockImplementationOnce(() =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 3 });
    await flush();
    t.toasts.at(-1)?.secondaryAction?.onClick();
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.toasts.at(-1)).toMatchObject({ tone: 'error' });
  });
});
