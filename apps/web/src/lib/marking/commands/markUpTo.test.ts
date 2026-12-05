import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { failed, flush, NOW, SERIES, setup } from '../testing/commandsHarness';

/** S03E01 and S03E08 watched; "I'm up to S03E04" */
const laterWatched = () =>
  setup({
    watched: [
      { episodeNumber: 1, seasonNumber: 3, watchedAt: 1000 },
      { episodeNumber: 8, seasonNumber: 3, watchedAt: 1000 },
    ],
  });

const pressUpTo = (t: ReturnType<typeof setup>) =>
  t.commands.markUpTo(
    SERIES,
    { episodeNumber: 4, seasonNumber: 3 },
    { kind: 'now' },
  );

describe('I’m up to when the mark fails', () => {
  it('leaves the later episodes watched: no unmark without the mark', async () => {
    const t = laterWatched();
    t.actions.markEpisodes.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    pressUpTo(t);
    await flush();
    expect(t.actions.unmarkEpisodes).not.toHaveBeenCalled();
    expect(Object.keys(t.view().watched).sort()).toEqual(['S03E01', 'S03E08']);
  });

  it('a mark saved in part keeps what it saved and still unmarks nothing', async () => {
    const t = laterWatched();
    t.actions.markEpisodes.mockImplementationOnce(
      () =>
        Promise.resolve({
          error: 'failed',
          ok: false,
          partial: {
            watched: [
              {
                episodeNumber: 4,
                runtime: 30,
                seasonNumber: 3,
                watchedAt: NOW,
              },
            ],
          },
        }) as never,
    );
    pressUpTo(t);
    await flush();
    expect(t.actions.unmarkEpisodes).not.toHaveBeenCalled();
    expect(Object.keys(t.view().watched).sort()).toEqual([
      'S03E01',
      'S03E04',
      'S03E08',
    ]);
  });

  it('Try again redoes the mark and then the unmark', async () => {
    const t = laterWatched();
    t.actions.markEpisodes.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    pressUpTo(t);
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.actions.unmarkEpisodes).toHaveBeenCalledWith({
      episodes: [{ episodeNumber: 8, seasonNumber: 3 }],
      seriesId: SERIES,
    });
    expect(t.view().watched.S03E04).toBeDefined();
    expect(t.view().watched.S03E08).toBeUndefined();
  });
});

describe('I’m up to across seasons', () => {
  const now = (seasonNumber: number, episodeNumber: number) => ({
    episodeNumber,
    seasonNumber,
    when: { kind: 'now' },
  });

  it('marks every open episode up to it, earlier seasons too, skipped ones left skipped, then unmarks the later ones', async () => {
    const t = laterWatched();
    pressUpTo(t);
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenCalledExactlyOnceWith({
      episodes: [
        now(1, 1),
        now(1, 2),
        now(1, 3),
        now(1, 4),
        now(3, 3),
        now(3, 4),
      ],
      seriesId: SERIES,
    });
    expect(t.actions.unmarkEpisodes).toHaveBeenCalledExactlyOnceWith({
      episodes: [{ episodeNumber: 8, seasonNumber: 3 }],
      seriesId: SERIES,
    });
    expect(Object.keys(t.view().watched).sort()).toEqual([
      'S01E01',
      'S01E02',
      'S01E03',
      'S01E04',
      'S03E01',
      'S03E03',
      'S03E04',
    ]);
    expect(t.view().skipped).toEqual(['S03E02']);
  });

  it('Undo brings the later episode back with its date; the skip never left', async () => {
    const t = laterWatched();
    pressUpTo(t);
    const undo = t.toasts.at(-1)?.action;
    await flush();
    undo?.onClick();
    expect(Object.keys(t.view().watched).sort()).toEqual(['S03E01', 'S03E08']);
    expect(t.view().watched.S03E08?.watchedAt).toBe(1000);
    expect(t.view().skipped).toEqual(['S03E02']);
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenLastCalledWith({
      episodes: [
        {
          episodeNumber: 8,
          seasonNumber: 3,
          when: { kind: 'restore', watchedAt: 1000 },
        },
      ],
      seriesId: SERIES,
    });
    expect(t.actions.updateSeriesPrefs).not.toHaveBeenCalled();
  });

  it('the mark saved but the unmark failed: both stay as the server has them, and it says part saved', async () => {
    const t = laterWatched();
    t.actions.unmarkEpisodes.mockImplementationOnce(failed);
    pressUpTo(t);
    await flush();
    expect(t.view().watched.S03E04).toBeDefined();
    expect(t.view().watched.S03E08).toBeDefined();
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Try again' },
      title: 'Saved part of it. The rest is back as it was.',
      tone: 'error',
    });
  });
});
