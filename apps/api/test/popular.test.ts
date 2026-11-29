import { describe, expect, it } from 'vitest';

import { onTmdb, requestedUrls } from './fakeHttp';
import { request } from './request';

describe('GET /popular/:year', () => {
  it('reads a stats year’s popular shows', async () => {
    onTmdb('/discover/tv', { page: 1, results: [], total_pages: 1 });

    expect((await request('/popular/2024')).status).toBe(200);
  });

  it('reads this year’s without one', async () => {
    onTmdb('/discover/tv', { page: 1, results: [], total_pages: 1 });

    expect((await request('/popular')).status).toBe(200);
  });

  it.each(['0000', '1999', '9999'])(
    'refuses %s, a year no stats page has, without asking TMDB',
    async (year) => {
      expect((await request(`/popular/${year}`)).status).toBe(400);
      expect(
        requestedUrls().filter((url) => url.host === 'api.themoviedb.org'),
      ).toEqual([]);
    },
  );
});
