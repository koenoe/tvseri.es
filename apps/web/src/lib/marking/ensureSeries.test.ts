import { afterEach, describe, expect, it, vi } from 'vitest';

import { ensureSeries } from './ensureSeries';
import { createMarkingStore } from './store';
import type { SeriesSeed } from './types';

const SERIES = 136315;

const SEED: SeriesSeed = {
  fetchedAt: 1_000,
  over: false,
  seasons: [{ airedEpisodeCount: 10, episodeCount: 10, seasonNumber: 1 }],
  seriesId: SERIES,
  status: {
    isFavorited: false,
    isWatchlisted: false,
    prefs: { firstTrackingAnsweredAt: 1, neverAskBefore: false, skipped: [] },
  },
  watched: [],
};

const answer = (status: number, body: unknown = SEED) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ensureSeries', () => {
  it('asks once for a show however many callers want it at the same time', async () => {
    const fetch = answer(200);
    vi.stubGlobal('fetch', fetch);
    const store = createMarkingStore();

    const results = await Promise.all([
      ensureSeries(store, SERIES),
      ensureSeries(store, SERIES),
      ensureSeries(store, SERIES),
    ]);

    expect(results).toEqual([true, true, true]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(`/api/me/series/${SERIES}`, {
      credentials: 'same-origin',
    });
    expect(store.getState().series[SERIES]).toBeDefined();
  });

  it('never asks for a show the store already has', async () => {
    const fetch = answer(200);
    vi.stubGlobal('fetch', fetch);
    const store = createMarkingStore();
    store.getState().seed(SEED, JSON.stringify(SEED));

    await expect(ensureSeries(store, SERIES)).resolves.toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks again for a show the store has when forced (an unavailable seed)', async () => {
    const fetch = answer(200);
    vi.stubGlobal('fetch', fetch);
    const store = createMarkingStore();
    store.getState().seed(SEED, JSON.stringify(SEED));

    await expect(ensureSeries(store, SERIES, { force: true })).resolves.toBe(
      true,
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('is false for a failed read, and asks again on the next call', async () => {
    const fetch = answer(500);
    vi.stubGlobal('fetch', fetch);
    const store = createMarkingStore();

    await expect(ensureSeries(store, SERIES)).resolves.toBe(false);
    await expect(ensureSeries(store, SERIES)).resolves.toBe(false);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(store.getState().series[SERIES]).toBeUndefined();
  });

  it('is false for an answer that is no seed (a newer or broken route), and seeds nothing', async () => {
    vi.stubGlobal('fetch', answer(200, { seasons: 'none', seriesId: SERIES }));
    const store = createMarkingStore();

    await expect(ensureSeries(store, SERIES)).resolves.toBe(false);
    expect(store.getState().series[SERIES]).toBeUndefined();
  });

  it('takes a watched episode from a source this page doesn’t know yet, without its source', async () => {
    const record = { episodeNumber: 1, runtime: 30, seasonNumber: 1 };
    vi.stubGlobal(
      'fetch',
      answer(200, {
        ...SEED,
        watched: [{ ...record, source: 'a-new-sync', watchedAt: 5 }],
      }),
    );
    const store = createMarkingStore();

    await expect(ensureSeries(store, SERIES)).resolves.toBe(true);
    expect(store.getState().series[SERIES]?.base.watched).toEqual({
      S01E01: { runtime: 30, watchedAt: 5 },
    });
  });

  it('drops a skipped code that is no episode, and keeps the rest of the show', async () => {
    const status = SEED.status!;
    vi.stubGlobal(
      'fetch',
      answer(200, {
        ...SEED,
        status: {
          ...status,
          prefs: { ...status.prefs, skipped: ['S01E02', 'later'] },
        },
      }),
    );
    const store = createMarkingStore();

    await expect(ensureSeries(store, SERIES)).resolves.toBe(true);
    expect(store.getState().series[SERIES]?.base.skipped).toEqual(['S01E02']);
  });
});
