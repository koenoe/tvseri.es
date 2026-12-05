import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { flush, NOW, SERIES, setup } from '../testing/commandsHarness';
import type { ToastInput } from '../toasts';

describe('toggleEpisode', () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it('marks Just now at once, then settles with the server record', async () => {
    t.commands.toggleEpisode(
      SERIES,
      { episodeNumber: 5, seasonNumber: 3 },
      {
        title: 'Children',
      },
    );
    expect(t.view().watched.S03E05).toEqual({ runtime: 0, watchedAt: NOW });
    await flush();
    expect(t.view().watched.S03E05).toEqual({ runtime: 30, watchedAt: NOW });
    expect(t.actions.markEpisodes).toHaveBeenCalledWith({
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      seriesId: SERIES,
    });
  });

  it('out of order on the page: the toast offers the ones before', () => {
    t.commands.toggleEpisode(
      SERIES,
      { episodeNumber: 5, seasonNumber: 3 },
      {
        title: 'Children',
      },
    );
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E05 Children · Just now');
    // E2 is skipped, so only E3 and E4 are open before E5
    expect(t.toasts.at(-1)?.secondaryAction?.label).toBe(
      'Mark the 2 before too',
    );
  });

  it('"Mark the ones before too" counts at once, before either write answers', () => {
    t.commands.toggleEpisode(
      SERIES,
      { episodeNumber: 5, seasonNumber: 3 },
      { title: 'Children' },
    );
    t.toasts.at(-1)?.secondaryAction?.onClick();
    expect(Object.keys(t.view().watched).sort()).toEqual([
      'S03E01',
      'S03E03',
      'S03E04',
      'S03E05',
    ]);
  });

  it('quick Just-now marks merge into one toast and one Undo', async () => {
    t.commands.toggleEpisode(SERIES, { episodeNumber: 3, seasonNumber: 3 });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 4, seasonNumber: 3 });
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E03–S03E04 · Just now');
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    expect(t.view().watched.S03E03).toBeUndefined();
    expect(t.view().watched.S03E04).toBeUndefined();
    await flush();
    expect(t.actions.unmarkEpisodes).toHaveBeenCalledWith({
      episodes: [
        { episodeNumber: 3, seasonNumber: 3 },
        { episodeNumber: 4, seasonNumber: 3 },
      ],
      seriesId: SERIES,
    });
  });

  it('a Just-now mark away from the run starts its own toast', () => {
    t.commands.toggleEpisode(SERIES, { episodeNumber: 3, seasonNumber: 3 });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    // "S03E03–S03E05" would claim S03E04 was marked too
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E05 · Just now');
  });

  it('a watched episode is unmarked', async () => {
    t.commands.toggleEpisode(
      SERIES,
      { episodeNumber: 1, seasonNumber: 3 },
      {
        title: 'Tomorrow',
      },
    );
    expect(t.view().watched.S03E01).toBeUndefined();
    expect(t.toasts.at(-1)?.title).toBe('S03E01 Tomorrow unmarked');
  });

  it('a skipped episode is marked watched and loses its skip', () => {
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 3 });
    expect(t.view().skipped).toEqual([]);
    expect(t.view().watched.S03E02).toBeDefined();
    // "incl. N skipped" is for bulk marks; one episode never says it
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E02 · Just now');
  });

  it('rolls back and shows the error toast with Try again', async () => {
    t.actions.markEpisodes.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeUndefined();
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Try again' },
      tone: 'error',
    });
  });

  it('a tab older than the site offers a reload, not a Try again that fails the same way', async () => {
    // what Next throws when a newer deployment no longer has this action
    const gone = Object.assign(new Error('Server Action was not found'), {
      name: 'UnrecognizedActionError',
    });
    t.actions.markEpisodes.mockImplementationOnce(() => Promise.reject(gone));
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeUndefined();
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Reload' },
      title: 'tvseri.es has been updated. Reload to save this.',
      tone: 'error',
    });
  });

  it('signed out: asks to sign in and changes nothing', () => {
    const signedOut = setup({ signedIn: false });
    signedOut.commands.toggleEpisode(SERIES, {
      episodeNumber: 5,
      seasonNumber: 3,
    });
    expect(signedOut.promptSignIn).toHaveBeenCalled();
    expect(signedOut.view().watched.S03E05).toBeUndefined();
    expect(signedOut.actions.markEpisodes).not.toHaveBeenCalled();
  });
});

describe('every mark toast: Undo, and Use release dates only for a bulk mark', () => {
  const shapeOf = (toast: ToastInput | undefined) => ({
    action: toast?.action?.label,
    secondary: toast?.secondaryAction?.label,
    title: toast?.title,
  });

  it('I’m up to: names the run and what it unmarked, offers release dates for the same episodes', async () => {
    const t = setup({
      watched: [
        { episodeNumber: 1, seasonNumber: 3, watchedAt: 1000 },
        { episodeNumber: 8, seasonNumber: 3, watchedAt: 1000 },
      ],
    });
    t.commands.markUpTo(
      SERIES,
      { episodeNumber: 4, seasonNumber: 3 },
      {
        kind: 'now',
      },
    );
    expect(shapeOf(t.toasts.at(-1))).toMatchSnapshot();
    await flush();
    t.toasts.at(-1)?.secondaryAction?.onClick();
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenLastCalledWith(
      expect.objectContaining({
        episodes: expect.arrayContaining([
          expect.objectContaining({
            episodeNumber: 4,
            seasonNumber: 3,
            when: expect.objectContaining({ kind: 'release' }),
          }),
        ]),
      }),
    );
  });

  it('Finished it all: no date, release dates offered for the whole show', () => {
    const t = setup();
    t.commands.answerFirstTracking(SERIES, 'finished');
    expect(shapeOf(t.toasts.at(-1))).toMatchSnapshot();
  });

  it('a picker answer for a set, and the same set from its own release-dates press', () => {
    const t = setup();
    const refs = [
      { episodeNumber: 5, seasonNumber: 3 },
      { episodeNumber: 6, seasonNumber: 3 },
    ];
    t.commands.markEpisodes(SERIES, refs, { kind: 'now' }, 'S03E05–S03E06');
    expect(shapeOf(t.toasts.at(-1))).toMatchSnapshot();
    t.toasts.at(-1)?.secondaryAction?.onClick();
    expect(shapeOf(t.toasts.at(-1))).toMatchSnapshot();
  });
});

describe('paintRun', () => {
  it('marks only the open ones of a run, with one toast and no release dates', async () => {
    const t = setup();
    t.commands.paintRun(
      SERIES,
      [1, 2, 3].map((episodeNumber) => ({ episodeNumber, seasonNumber: 3 })),
      'mark',
    );
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Undo' },
      title: 'Marked S03E01–S03E03 · Just now · incl. 1 skipped',
    });
    expect(t.toasts.at(-1)?.secondaryAction).toBeUndefined();
    await flush();
    // S03E01 is already watched: its date is never touched
    expect(t.actions.markEpisodes).toHaveBeenCalledExactlyOnceWith({
      episodes: [
        { episodeNumber: 2, seasonNumber: 3, when: { kind: 'now' } },
        { episodeNumber: 3, seasonNumber: 3, when: { kind: 'now' } },
      ],
      seriesId: SERIES,
    });
    expect(t.view().watched.S03E01?.watchedAt).toBe(1000);
  });

  it('an unmark run reads Unmarked S03E01–S03E02', () => {
    const t = setup();
    t.commands.paintRun(
      SERIES,
      [1, 2].map((episodeNumber) => ({ episodeNumber, seasonNumber: 3 })),
      'unmark',
    );
    expect(t.toasts.at(-1)?.title).toBe('Unmarked S03E01–S03E02');
    expect(t.view().watched.S03E01).toBeUndefined();
  });
});
