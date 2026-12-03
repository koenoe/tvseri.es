import { describe, expect, it } from 'vitest';

import { bingeKey, readBingeDays } from '@/lib/bingeDay';
import { requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';

describe('readBingeDays: one capped read of a request’s binge days', () => {
  it('makes at most 10 TMDB calls however many seasons are cold; the rest fill in later', async () => {
    const ids = Array.from({ length: 14 }, (_, index) => 6100 + index);
    for (const id of ids) {
      fakeShow({
        id,
        seasons: [{ airDate: '2026-10-16', episodes: 10, finale: true }],
        status: 'Returning Series',
      });
    }
    resetRequests();
    const reads = ids.map((id) => ({
      facts: {
        id,
        lastEpisodeToAir: null,
        nextEpisodeToAir: null,
        seasons: [],
        status: 'Returning Series',
      },
      season: 1,
    }));
    const days = await readBingeDays(reads);
    expect(requestedUrls().length).toBeLessThanOrEqual(10);
    expect(days.size).toBe(requestedUrls().length);
    expect(days.get(bingeKey(ids[0] as number, 1))).toEqual({
      count: 10,
      date: '2026-12-18',
    });

    // a later view reads the stored ones from the cache and fills the rest
    resetRequests();
    const again = await readBingeDays(reads);
    expect(again.size).toBe(14);
  });

  it('dates a season as long as the one before without a finale mark (Dexter: Resurrection S2)', async () => {
    fakeShow({
      id: 6200,
      seasons: [
        { airDate: '2025-10-16', episodes: 10 },
        { airDate: '2026-10-16', episodes: 10 },
      ],
      status: 'Returning Series',
    });
    const seasons = [
      { airDate: '2025-10-16', episodeCount: 10, seasonNumber: 1 },
      { airDate: '2026-10-16', episodeCount: 10, seasonNumber: 2 },
    ];
    const days = await readBingeDays([
      {
        facts: {
          id: 6200,
          lastEpisodeToAir: null,
          nextEpisodeToAir: null,
          seasons,
          status: 'Returning Series',
        },
        season: 2,
      },
    ]);
    expect(days.get(bingeKey(6200, 2))).toEqual({
      count: 10,
      date: '2026-12-18',
    });
  });
});
