import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { flush, NOW, SERIES, setup } from '../testing/commandsHarness';

describe('Undo after a failure or before the answer', () => {
  it('Undo of a mark that saved only part takes back exactly what was saved', async () => {
    const t = setup();
    t.actions.markScope.mockImplementationOnce(
      () =>
        Promise.resolve({
          error: 'failed',
          ok: false,
          partial: {
            watched: [
              {
                episodeNumber: 3,
                runtime: 30,
                seasonNumber: 3,
                watchedAt: NOW,
              },
            ],
          },
        }) as never,
    );
    t.commands.toggleScope(SERIES, 3);
    const undo = t.toasts.at(-1)?.action;
    await flush();
    expect(Object.keys(t.view().watched).sort()).toEqual(['S03E01', 'S03E03']);
    undo?.onClick();
    await flush();
    expect(t.actions.unmarkEpisodes).toHaveBeenCalledExactlyOnceWith({
      episodes: [{ episodeNumber: 3, seasonNumber: 3 }],
      seriesId: SERIES,
    });
    expect(Object.keys(t.view().watched)).toEqual(['S03E01']);
    expect(t.view().skipped).toEqual(['S03E02']);
  });

  it('Undo before the mark answered: the unmark goes after the mark, and the episode ends unwatched', async () => {
    const t = setup();
    const order: string[] = [];
    let release: () => void = () => {};
    t.actions.markEpisodes.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            order.push('mark');
            resolve({
              data: {
                watched: [
                  {
                    episodeNumber: 5,
                    runtime: 30,
                    seasonNumber: 3,
                    watchedAt: NOW,
                  },
                ],
              },
              ok: true,
            });
          };
        }) as never,
    );
    t.actions.unmarkEpisodes.mockImplementationOnce(() => {
      order.push('unmark');
      return Promise.resolve({ data: undefined, ok: true }) as never;
    });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.toasts.at(-1)?.action?.onClick();
    expect(t.view().watched.S03E05).toBeUndefined();
    await flush();
    expect(order).toEqual([]);
    release();
    await flush();
    await flush();
    expect(order).toEqual(['mark', 'unmark']);
    expect(t.view().watched.S03E05).toBeUndefined();
  });

  it('a new date keeps the runtime, and Undo sends the old date back', async () => {
    const t = setup({
      watched: [
        { episodeNumber: 1, runtime: 25, seasonNumber: 3, watchedAt: 1000 },
      ],
    });
    const day = new Date(2026, 0, 5);
    t.commands.setWhen(
      SERIES,
      [{ episodeNumber: 1, seasonNumber: 3 }],
      { day, kind: 'day' },
      'S03E01',
    );
    // 21:00 on the picked day
    const evening = new Date(2026, 0, 5, 21).getTime();
    expect(t.view().watched.S03E01).toEqual({
      runtime: 25,
      watchedAt: evening,
    });
    const undo = t.toasts.at(-1)?.action;
    await flush();
    undo?.onClick();
    expect(t.view().watched.S03E01).toEqual({ runtime: 25, watchedAt: 1000 });
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenLastCalledWith({
      episodes: [
        {
          episodeNumber: 1,
          seasonNumber: 3,
          // its minutes too: TMDB may no longer list the episode
          when: { kind: 'restore', runtime: 25, watchedAt: 1000 },
        },
      ],
      seriesId: SERIES,
    });
  });
});

describe('Undo of an unmark puts records back exactly', () => {
  it('sends each record’s date, no-date flag, service, import and source', async () => {
    const importId = '7f9c2c1e-5b8a-4d3e-9f10-2a6b8c4d5e6f';
    const syncTag = `netflix-sync:${importId}`;
    const t = setup({
      watched: [
        {
          episodeNumber: 5,
          seasonNumber: 3,
          watchedAt: Date.UTC(2024, 0, 1),
          watchProviderName: 'Plex',
        },
        {
          dateUnknown: true,
          episodeNumber: 6,
          importId,
          seasonNumber: 3,
          watchedAt: Date.UTC(2024, 0, 2),
        },
        {
          episodeNumber: 7,
          importId: syncTag,
          seasonNumber: 3,
          source: 'netflix-sync',
          watchedAt: Date.UTC(2024, 0, 3),
          watchProviderName: 'Netflix',
        },
      ],
    });
    t.commands.paintRun(
      SERIES,
      [
        { episodeNumber: 5, seasonNumber: 3 },
        { episodeNumber: 6, seasonNumber: 3 },
        { episodeNumber: 7, seasonNumber: 3 },
      ],
      'unmark',
    );
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenLastCalledWith({
      episodes: [
        {
          episodeNumber: 5,
          seasonNumber: 3,
          when: {
            kind: 'restore',
            provider: 'Plex',
            source: 'plex',
            watchedAt: Date.UTC(2024, 0, 1),
          },
        },
        {
          episodeNumber: 6,
          seasonNumber: 3,
          when: {
            dateUnknown: true,
            importId,
            kind: 'restore',
            source: 'csv',
            watchedAt: Date.UTC(2024, 0, 2),
          },
        },
        {
          episodeNumber: 7,
          seasonNumber: 3,
          when: {
            importId: syncTag,
            kind: 'restore',
            provider: 'Netflix',
            source: 'netflix-sync',
            watchedAt: Date.UTC(2024, 0, 3),
          },
        },
      ],
      seriesId: SERIES,
    });
  });
});

/**
 * The welcome keeps where a series was picked beside its marks; a toast's
 * Undo puts that back too (`onNextUndo`)
 */
describe('onNextUndo: what a show’s next Undo also puts back', () => {
  it('runs once with the toast’s Undo, and never for a show it wasn’t asked for', async () => {
    const t = setup();
    const putBack = vi.fn();
    const other = vi.fn();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.commands.onNextUndo(SERIES, putBack);
    t.commands.onNextUndo(SERIES + 1, other);
    await flush();
    expect(putBack).not.toHaveBeenCalled();

    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(putBack).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();

    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(putBack).toHaveBeenCalledTimes(1);
  });

  it('keeps only the latest answer’s, and none once cleared', async () => {
    const t = setup();
    const first = vi.fn();
    const latest = vi.fn();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.commands.onNextUndo(SERIES, first);
    t.commands.onNextUndo(SERIES, latest);
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);

    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.commands.onNextUndo(SERIES, latest);
    t.commands.onNextUndo(SERIES, null);
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(latest).toHaveBeenCalledTimes(1);
  });
});
