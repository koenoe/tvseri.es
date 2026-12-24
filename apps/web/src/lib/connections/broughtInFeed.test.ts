import type { WatchSource } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { loadHistoryPage } = vi.hoisted(() => ({ loadHistoryPage: vi.fn() }));
vi.mock('@/lib/profile/pages', () => ({ loadHistoryPage }));

const { loadBroughtInFeed } = await import('./broughtInFeed');

const watched = (watchedAt: number, source?: WatchSource) => ({
  episodeNumber: 4,
  seasonNumber: 2,
  seriesId: 136315,
  source,
  title: 'The Bear',
  watchedAt,
});

const read = () => loadBroughtInFeed({ accessToken: 'token', userId: 'alex' });

beforeEach(() => {
  loadHistoryPage.mockReset();
});

describe('loadBroughtInFeed', () => {
  it('lists what each service and Plex brought in, in History’s order, never a mark made here or an import', async () => {
    loadHistoryPage.mockResolvedValue({
      items: [
        watched(5, 'netflix-sync'),
        watched(4, 'here'),
        watched(3, 'plex'),
        watched(2, 'csv'),
        watched(1, 'netflix-sync'),
      ],
    });
    const { items, services } = await read();
    expect(items.map(({ at, service }) => [at, service])).toEqual([
      [5, 'netflix'],
      [3, 'plex'],
      [1, 'netflix'],
    ]);
    expect(items[0]).toMatchObject({ code: 'S02E04', poster: null });
    // each row's service is named once, for its bar and its name
    expect(services.map(({ id, name }) => [id, name])).toEqual([
      ['netflix', 'Netflix'],
      ['plex', 'Plex'],
    ]);
    expect(loadHistoryPage).toHaveBeenCalledWith(
      expect.objectContaining({ from: 'services', userId: 'alex' }),
    );
  });

  it('says so when nothing came in yet', async () => {
    loadHistoryPage.mockResolvedValue({ items: [] });
    expect(await read()).toMatchObject({
      empty: 'What your services bring in shows here, newest first.',
      items: [],
      services: [],
    });
  });
});
