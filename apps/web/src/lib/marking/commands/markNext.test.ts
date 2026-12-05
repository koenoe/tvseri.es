import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { flush, NOW, SERIES, setup } from '../testing/commandsHarness';
import type { SeriesSeed } from '../types';

describe('markNext on a seeded show', () => {
  it('marks Next up at once and answers with it', async () => {
    const t = setup();
    await expect(t.commands.markNext(SERIES)).resolves.toEqual({
      episodeNumber: 1,
      seasonNumber: 1,
    });
    expect(t.view().watched.S01E01).toBeDefined();
    expect(t.actions.markNextEpisode).not.toHaveBeenCalled();
  });

  it('writes nothing when every aired episode is marked', async () => {
    const t = setup({
      seasons: [{ airedEpisodeCount: 1, episodeCount: 2, seasonNumber: 1 }],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    await expect(t.commands.markNext(SERIES)).resolves.toBeNull();
    await flush();
    expect(t.actions.markEpisodes).not.toHaveBeenCalled();
    expect(t.actions.markNextEpisode).not.toHaveBeenCalled();
  });

  it('signed out: asks to sign in before any toast and marks nothing', async () => {
    const t = setup({ signedIn: false });
    await expect(t.commands.markNext(SERIES)).resolves.toBeNull();
    await flush();
    expect(t.promptSignIn).toHaveBeenCalledTimes(1);
    expect(t.toasts).toEqual([]);
    expect(t.view().watched.S01E01).toBeUndefined();
    expect(t.actions.markEpisodes).not.toHaveBeenCalled();
  });
});

describe('markNext on a show the store has not seeded', () => {
  const OTHER = 990003;
  const seedAfter = (watched: number): SeriesSeed => ({
    fetchedAt: NOW,
    over: false,
    seasons: [{ airedEpisodeCount: 9, episodeCount: 9, seasonNumber: 1 }],
    seriesId: OTHER,
    status: {
      isFavorited: false,
      isWatchlisted: false,
      prefs: {
        firstTrackingAnsweredAt: null,
        neverAskBefore: false,
        skipped: [],
      },
    },
    watched: Array.from({ length: watched }, (_, index) => ({
      episodeNumber: index + 1,
      seasonNumber: 1,
      watchedAt: 1000,
    })),
  });

  it('seeds the store with the show after the write, and an older seed can’t undo it', async () => {
    const t = setup();
    t.actions.markNextEpisode.mockResolvedValue({
      data: {
        episode: { episodeNumber: 8, seasonNumber: 1 },
        seed: seedAfter(8),
        watched: [],
      },
      ok: true,
    });
    await t.commands.markNext(OTHER);
    const view = () => t.store.getState().series[OTHER]?.view;
    expect(view()?.watched.S01E08).toBeDefined();
    expect(t.toasts.at(-1)?.title).toBe('Marked S01E08 · Just now');

    // the Remote's own seed, read before the write, lands late
    t.store.getState().seed({ ...seedAfter(7), fetchedAt: NOW - 500 }, 'late');
    expect(view()?.watched.S01E08).toBeDefined();
  });

  it('Mark next on an unseeded show ends its stop and takes it off the watchlist', async () => {
    const t = setup();
    await t.commands.stop(OTHER, 'Dark');
    t.actions.markNextEpisode.mockResolvedValue({
      data: {
        episode: { episodeNumber: 1, seasonNumber: 1 },
        seed: { seasons: [], seriesId: OTHER },
        watched: [],
      },
      ok: true,
    });
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [], watched: [], watchlist: [OTHER] },
      status: 'ready',
    });
    await t.commands.markNext(OTHER);
    expect(t.store.getState().stopped[OTHER]).toBe(false);
    expect(t.store.getState().library).toMatchObject({
      ids: { inProgress: [OTHER], watchlist: [] },
    });
  });
});

describe('markNext when the action throws', () => {
  it('resolves null with the error toast', async () => {
    const t = setup();
    t.actions.markNextEpisode.mockRejectedValue(new Error('Failed to fetch'));
    await expect(t.commands.markNext(990005)).resolves.toBeNull();
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });
});
