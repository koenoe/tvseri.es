import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { MAX_EPISODES_PER_MARK_ACTION } from '@tvseri.es/schemas';

import { failed, flush, NOW, SERIES, setup } from '../testing/commandsHarness';
import type { SeriesSeed } from '../types';

describe('a write that fails part-way', () => {
  it('keeps what the server saved, rolls back the rest and says so', async () => {
    const t = setup();
    t.actions.markScope.mockImplementationOnce(
      () =>
        Promise.resolve({
          at: 5_000,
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
              {
                episodeNumber: 2,
                runtime: 30,
                seasonNumber: 1,
                watchedAt: NOW,
              },
            ],
          },
        }) as never,
    );
    t.commands.toggleScope(SERIES);
    await flush();
    expect(Object.keys(t.view().watched).sort()).toEqual([
      'S01E01',
      'S01E02',
      'S03E01',
    ]);
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Try again' },
      title: 'Saved part of it. The rest is back as it was.',
      tone: 'error',
    });
  });

  it('"Finished it all" keeps the answer when the mark fails', async () => {
    const t = setup();
    t.actions.markScope.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    t.commands.answerFirstTracking(SERIES, 'finished');
    await flush();
    await flush();
    expect(t.view().prefs?.firstTrackingAnsweredAt).toBe(NOW);
    expect(Object.keys(t.view().watched)).toEqual(['S03E01']);
  });
});

describe('a mark too big for one request that fails part-way', () => {
  const COUNT = MAX_EPISODES_PER_MARK_ACTION + 1;

  it('keeps the request that saved, rolls back the rest, and Try again finishes it', async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: COUNT, episodeCount: COUNT, seasonNumber: 1 },
      ],
      watched: [],
    });
    const real = t.actions.markEpisodes.getMockImplementation();
    t.actions.markEpisodes
      .mockImplementationOnce((input) => real!(input))
      .mockImplementationOnce(failed);
    const refs = Array.from({ length: COUNT }, (_, index) => ({
      episodeNumber: index + 1,
      seasonNumber: 1,
    }));
    t.commands.markEpisodes(SERIES, refs, { kind: 'now' }, 'Season 1');
    expect(Object.keys(t.view().watched)).toHaveLength(COUNT);
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenCalledTimes(2);
    expect(Object.keys(t.view().watched)).toHaveLength(COUNT - 1);
    expect(t.view().watched[`S01E${COUNT}`]).toBeUndefined();
    const retry = t.toasts.at(-1);
    expect(retry?.title).toBe('Saved part of it. The rest is back as it was.');
    retry?.action?.onClick();
    await flush();
    expect(Object.keys(t.view().watched)).toHaveLength(COUNT);
  });
});

describe('a write that throws or finds the session gone', () => {
  it('a throw rolls back with the error toast, and the next write to the show still goes out', async () => {
    const t = setup();
    t.actions.markEpisodes.mockImplementationOnce(() =>
      Promise.reject(new Error('Failed to fetch')),
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeUndefined();
    expect(t.toasts.at(-1)?.tone).toBe('error');
    t.commands.toggleEpisode(SERIES, { episodeNumber: 6, seasonNumber: 3 });
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenCalledTimes(2);
    expect(t.view().watched.S03E06).toEqual({ runtime: 30, watchedAt: NOW });
  });

  it('a session that ended asks to sign in instead of the error toast', async () => {
    const t = setup();
    t.actions.markEpisodes.mockImplementationOnce(
      () => Promise.resolve({ error: 'unauthenticated', ok: false }) as never,
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeUndefined();
    expect(t.promptSignIn).toHaveBeenCalledTimes(1);
    expect(t.toasts.some((toast) => toast.tone === 'error')).toBe(false);
  });

  it('another show never waits for this one’s write', async () => {
    const OTHER = 990006;
    const t = setup();
    t.actions.markEpisodes.mockImplementationOnce(
      () => new Promise(() => {}) as never,
    );
    t.store.getState().seed(
      {
        over: false,
        seasons: [{ airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 }],
        seriesId: OTHER,
      },
      'other',
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.commands.toggleEpisode(OTHER, { episodeNumber: 1, seasonNumber: 1 });
    await flush();
    expect(t.store.getState().series[OTHER]?.view.watched.S01E01).toEqual({
      runtime: 30,
      watchedAt: NOW,
    });
  });
});

describe('runs for one show never interleave', () => {
  it('a second run waits for the first run’s requests', async () => {
    const t = setup();
    const order: string[] = [];
    let release: () => void = () => {};
    t.actions.markEpisodes.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            order.push('first');
            resolve({ data: { watched: [] }, ok: true });
          };
        }) as never,
    );
    t.actions.unmarkEpisodes.mockImplementationOnce(() => {
      order.push('second');
      return Promise.resolve({ data: undefined, ok: true }) as never;
    });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 3 });
    await flush();
    expect(order).toEqual([]);
    release();
    await flush();
    await flush();
    expect(order).toEqual(['first', 'second']);
  });
});

describe('a press command resolves when its write settled (the press gate)', () => {
  const holdMark = (t: ReturnType<typeof setup>) => {
    let release: () => void = () => {};
    t.actions.markEpisodes.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ data: { watched: [] }, ok: true });
        }) as never,
    );
    return () => release();
  };

  it.each([
    [
      'toggleEpisode',
      (t: ReturnType<typeof setup>) =>
        t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 }),
    ],
  ])('%s', async (_, press) => {
    const t = setup();
    const release = holdMark(t);
    let settled = false;
    void Promise.resolve(press(t)).then(() => {
      settled = true;
    });
    await flush();
    expect(settled).toBe(false);
    release();
    await flush();
    expect(settled).toBe(true);
  });

  it('toggleScope', async () => {
    const t = setup();
    let release: () => void = () => {};
    t.actions.markScope.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ data: { watched: [] }, ok: true });
        }) as never,
    );
    let settled = false;
    void Promise.resolve(t.commands.toggleScope(SERIES, 3)).then(() => {
      settled = true;
    });
    await flush();
    expect(settled).toBe(false);
    release();
    await flush();
    expect(settled).toBe(true);
  });
});

describe('an episode write moves the store past older page data', () => {
  /** The test seed (`seed`), read again at `fetchedAt` without S03E05 */
  const olderSeed = (fetchedAt: number): SeriesSeed => ({
    fetchedAt,
    over: false,
    seasons: [
      { airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 1 },
      { airedEpisodeCount: 10, episodeCount: 10, seasonNumber: 3 },
    ],
    seriesId: SERIES,
    status: {
      isFavorited: false,
      isWatchlisted: false,
      prefs: {
        firstTrackingAnsweredAt: null,
        neverAskBefore: false,
        skipped: ['S03E02'],
      },
    },
    watched: [{ episodeNumber: 1, seasonNumber: 3, watchedAt: 1000 }],
  });

  it('a seed fetched before a settled single mark can’t undo it', async () => {
    const t = setup();
    const real = t.actions.markEpisodes.getMockImplementation()!;
    t.actions.markEpisodes.mockImplementationOnce((input) =>
      real(input).then((result) => ({ ...result, at: NOW + 5_000 })),
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    t.store.getState().seed(olderSeed(NOW + 1_000), 'older');
    expect(t.view().watched.S03E05).toBeDefined();
  });

  it('a failure part-way: a seed fetched before it can’t undo what saved', async () => {
    const COUNT = MAX_EPISODES_PER_MARK_ACTION + 1;
    const seasons = [
      { airedEpisodeCount: COUNT, episodeCount: COUNT, seasonNumber: 1 },
    ];
    const t = setup({ seasons, watched: [] });
    const real = t.actions.markEpisodes.getMockImplementation()!;
    t.actions.markEpisodes
      .mockImplementationOnce((input) =>
        real(input).then((result) => ({ ...result, at: NOW + 5_000 })),
      )
      .mockImplementationOnce(failed);
    const refs = Array.from({ length: COUNT }, (_, index) => ({
      episodeNumber: index + 1,
      seasonNumber: 1,
    }));
    t.commands.markEpisodes(SERIES, refs, { kind: 'now' }, 'Season 1');
    await flush();
    t.store
      .getState()
      .seed({ ...olderSeed(NOW + 1_000), seasons, watched: [] }, 'older');
    expect(t.view().watched.S01E01).toBeDefined();
  });
});

describe('a run of quick Just-now marks (the merge run)', () => {
  it('ends at any other command: the next mark starts its own toast', () => {
    const t = setup();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 3, seasonNumber: 3 });
    t.commands.setWhen(
      SERIES,
      [{ episodeNumber: 8, seasonNumber: 3 }],
      { kind: 'unknown' },
      'S03E08',
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 4, seasonNumber: 3 });
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E04 · Just now');
  });

  it('ends when a write fails: the next mark starts its own toast', async () => {
    const t = setup();
    t.actions.markEpisodes.mockImplementationOnce(failed);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 3, seasonNumber: 3 });
    await flush();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 4, seasonNumber: 3 });
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E04 · Just now');
  });
});
