import type { TvSeries, User } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ViewerContext } from '@/auth/viewerContext';

const SERIES = {
  id: 7,
  posterPath: '/p.jpg',
  seasons: [
    {
      airDate: '2024-01-01',
      episodes: [],
      numberOfAiredEpisodes: 3,
      numberOfEpisodes: 3,
      seasonNumber: 1,
    },
  ],
  slug: 'seven',
  status: 'Ended',
  title: 'Seven',
} as unknown as TvSeries;

vi.mock('@/lib/series/forWrite', () => ({
  loadSeasonForWrite: vi.fn(async () => ({
    episodes: [1, 2, 3].map((episodeNumber) => ({
      airDate: '2024-01-01',
      episodeNumber,
      hasAired: true,
      runtime: 30,
      seasonNumber: 1,
      stillPath: null,
      title: `E${episodeNumber}`,
    })),
    seasonNumber: 1,
  })),
  loadSeriesForWrite: vi.fn(async () => SERIES),
}));
vi.mock('@/lib/series/loaders', () => ({
  loadWatchProviders: vi.fn(async () => []),
}));
vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchProgress: vi.fn(async () => [
    { episodeNumber: 1, runtime: 30, seasonNumber: 1, watchedAt: 1 },
  ]),
  fetchSeriesStatus: vi.fn(async () => ({
    isFavorited: false,
    isWatchlisted: false,
    prefs: { skipped: [] },
  })),
  patchPrefs: vi.fn(async () => ({ paused: 'stop', skipped: [] })),
  postBatch: vi.fn(async () => [
    { episodeNumber: 2, runtime: 30, seasonNumber: 1, watchedAt: 2 },
  ]),
  postBatchDelete: vi.fn(async () => {}),
  removeFromList: vi.fn(async () => {}),
}));

const { writeMarks } = await import('./write');
const api = await import('./api');
const { loadSeriesForWrite } = await import('@/lib/series/forWrite');

const USER = { country: 'GB', id: 'user-1', watchProviders: [] };

/** A viewer as any adapter builds it: no cookie involved */
const viewer = (user: Partial<User> | null = USER): ViewerContext => ({
  accessToken: 'token',
  id: 'user-1',
  user: vi.fn(async () => user as User | null),
});

const OPTIONS = { region: async () => 'GB' };

beforeEach(() => {
  vi.mocked(api.postBatch).mockClear();
  vi.mocked(loadSeriesForWrite).mockClear();
});

describe('writeMarks, for any viewer adapter', () => {
  it('marks Next up for a show nobody seeded, reading the show once', async () => {
    const result = await writeMarks(
      viewer(),
      { kind: 'mark-next', seriesId: 7 },
      OPTIONS,
    );

    expect(result).toMatchObject({
      data: {
        episode: { episodeNumber: 2, seasonNumber: 1 },
        watched: [{ episodeNumber: 2, seasonNumber: 1 }],
      },
      ok: true,
    });
    expect(api.postBatch).toHaveBeenCalledWith(
      { accessToken: 'token', userId: 'user-1' },
      [
        expect.objectContaining({
          episode: expect.anything(),
          userId: 'user-1',
        }),
      ],
      { restore: false },
    );
    expect(loadSeriesForWrite).toHaveBeenCalledTimes(1);
  });

  it('dates a Just now mark with the time it is given', async () => {
    await writeMarks(
      viewer(),
      {
        episodes: [
          { episodeNumber: 2, seasonNumber: 1, when: { kind: 'now' } },
        ],
        kind: 'mark-episodes',
        seriesId: 7,
      },
      { ...OPTIONS, now: 1_700_000_000_000 },
    );

    expect(api.postBatch).toHaveBeenCalledWith(
      expect.anything(),
      [expect.objectContaining({ watchedAt: 1_700_000_000_000 })],
      { restore: false },
    );
  });

  it('answers no-profile, writing nothing, when the viewer’s profile can’t be read', async () => {
    const result = await writeMarks(
      viewer(null),
      { kind: 'mark-scope', seriesId: 7, when: { kind: 'now' } },
      OPTIONS,
    );

    expect(result).toEqual({ error: 'no-profile', ok: false });
    expect(api.postBatch).not.toHaveBeenCalled();
  });

  it('asks for the profile only when the write needs it', async () => {
    const ctx = viewer();
    await writeMarks(
      ctx,
      { kind: 'set-in-list', list: 'watchlist', seriesId: 7, value: false },
      OPTIONS,
    );

    expect(ctx.user).not.toHaveBeenCalled();
  });
});

describe('writeMarks: stop-at, a partial watch told as history', () => {
  const STOP = {
    kind: 'stop-at',
    seriesId: 7,
    upTo: { episodeNumber: 2, seasonNumber: 1 },
  } as const;

  beforeEach(() => {
    // S01E01 and S01E03 watched: a stop after S01E02 marks E02, takes E03 off
    vi.mocked(api.fetchProgress).mockResolvedValueOnce([
      { episodeNumber: 1, runtime: 30, seasonNumber: 1, watchedAt: 1 },
      { episodeNumber: 3, runtime: 30, seasonNumber: 1, watchedAt: 3 },
    ]);
    vi.mocked(api.postBatchDelete).mockClear();
    vi.mocked(api.patchPrefs).mockClear();
  });

  // The stop goes last: a mark landing after it would end it (the API ends
  // a stop on a new regular watch)
  it('marks, then unmarks the later episodes, and only then stops', async () => {
    const order: string[] = [];
    vi.mocked(api.postBatch).mockImplementationOnce(async () => {
      order.push('mark');
      return [{ episodeNumber: 2, runtime: 30, seasonNumber: 1, watchedAt: 2 }];
    });
    vi.mocked(api.postBatchDelete).mockImplementationOnce(async () => {
      order.push('unmark');
    });
    vi.mocked(api.patchPrefs).mockImplementationOnce(async () => {
      order.push('stop');
      return { paused: 'stop', skipped: [] } as never;
    });

    const result = await writeMarks(viewer(), STOP, OPTIONS);

    expect(order).toEqual(['mark', 'unmark', 'stop']);
    expect(api.postBatch).toHaveBeenCalledWith(
      expect.anything(),
      [
        expect.objectContaining({
          dateUnknown: true,
          episode: expect.objectContaining({ episodeNumber: 2 }),
        }),
      ],
      { restore: false },
    );
    expect(api.patchPrefs).toHaveBeenCalledWith('token', 7, { paused: 'stop' });
    expect(result).toMatchObject({
      data: {
        unmarked: [{ episodeNumber: 3, seasonNumber: 1 }],
        watched: [{ episodeNumber: 2, seasonNumber: 1 }],
      },
      ok: true,
    });
  });

  it('answers what it saved when the stop fails, so the client keeps the marks and drops the stop', async () => {
    vi.mocked(api.patchPrefs).mockRejectedValueOnce(new Error('down'));

    const result = await writeMarks(viewer(), STOP, OPTIONS);

    expect(result).toMatchObject({
      ok: false,
      partial: {
        unmarked: [{ episodeNumber: 3, seasonNumber: 1 }],
        watched: [{ episodeNumber: 2, seasonNumber: 1 }],
      },
    });
  });

  it('never stops when the marks failed', async () => {
    vi.mocked(api.postBatch).mockRejectedValueOnce(new Error('down'));

    const result = await writeMarks(viewer(), STOP, OPTIONS);

    expect(result.ok).toBe(false);
    expect(api.patchPrefs).not.toHaveBeenCalled();
    expect(api.postBatchDelete).not.toHaveBeenCalled();
  });
});
