import type { WatchedItem } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadHistoryPage } from './pages';

const apiFetch = vi.fn();

vi.mock('@/lib/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetch(...args),
}));

const IMPORT = '7f9c2c1e-5b8a-4d3e-9f10-2a6b8c4d5e6f';

const watched = (
  episodeNumber: number,
  extra: Partial<WatchedItem> = {},
): WatchedItem => ({
  episodeNumber,
  episodeTitle: `Episode ${episodeNumber}`,
  posterImage: '',
  posterPath: '',
  runtime: 50,
  seasonNumber: 1,
  seriesId: 1,
  slug: 'one',
  title: 'One',
  userId: 'u1',
  watchedAt: 1_700_000_000_000 - episodeNumber,
  ...extra,
});

beforeEach(() => {
  apiFetch.mockReset();
});

describe('loadHistoryPage: History’s pages, by source too', () => {
  it('names each episode’s source, read from an older API’s import id too, never the id', async () => {
    apiFetch.mockResolvedValue({
      items: [
        watched(1, { source: 'plex' }),
        watched(2, { importId: `netflix-sync:${IMPORT}` }),
        watched(3),
      ],
      nextCursor: null,
    });
    const page = await loadHistoryPage({ accessToken: 't', userId: 'u1' });
    expect(page.items.map((item) => item.source ?? null)).toEqual([
      'plex',
      'netflix-sync',
      null,
    ]);
    expect(JSON.stringify(page.items)).not.toContain(IMPORT);
  });

  it('marks the owner’s open last import, so its tag links there', async () => {
    apiFetch.mockResolvedValue({
      items: [
        watched(1, { importId: IMPORT, source: 'csv' }),
        watched(2, {
          importId: 'a1b2c3d4-0000-4000-8000-000000000000',
          source: 'csv',
        }),
      ],
      nextCursor: null,
    });
    const page = await loadHistoryPage({
      accessToken: 't',
      openImport: IMPORT,
      userId: 'u1',
    });
    expect(page.items.map((item) => item.lastImport ?? false)).toEqual([
      true,
      false,
    ]);
  });

  it('`from` reads only that source, and reads on past empty pages to the first watch', async () => {
    apiFetch
      .mockResolvedValueOnce({ items: [], nextCursor: 'c1' })
      .mockResolvedValueOnce({ items: [], nextCursor: 'c2' })
      .mockResolvedValueOnce({
        items: [watched(1, { source: 'plex' })],
        newer: null,
        nextCursor: 'c3',
      });
    const page = await loadHistoryPage({
      accessToken: 't',
      from: 'plex',
      limit: 100,
      userId: 'u1',
    });
    expect(apiFetch).toHaveBeenCalledTimes(3);
    expect(apiFetch).toHaveBeenNthCalledWith(1, '/user/:id/watched', {
      accessToken: 't',
      params: { id: 'u1' },
      query: {
        cursor: undefined,
        end_date: undefined,
        from: 'plex',
        limit: 100,
        start_date: undefined,
      },
    });
    expect(apiFetch.mock.calls[2]?.[1].query.cursor).toBe('c2');
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe('c3');
  });

  it('keeps the first read’s nearest watches outside the range (the zero state)', async () => {
    const newer = Date.UTC(2025, 4, 3);
    apiFetch
      .mockResolvedValueOnce({
        items: [],
        newer,
        nextCursor: 'c1',
        older: null,
      })
      .mockResolvedValueOnce({ items: [], nextCursor: null });
    const page = await loadHistoryPage({
      accessToken: 't',
      endDate: '2025-03-31T23:59:59.999Z',
      from: 'plex',
      startDate: '2000-01-01T00:00:00.000Z',
      userId: 'u1',
    });
    expect(page).toEqual({ items: [], newer, nextCursor: null });
  });
});
