import { describe, expect, it } from 'vitest';

import { onTmdb, requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';

const offer = (id: number, name: string) => ({
  display_priority: id,
  logo_path: `/l${id}.png`,
  provider_id: id,
  provider_name: name,
});

const tmdbCalls = () =>
  requestedUrls().filter((url) => url.host === 'api.themoviedb.org');

/** A show TMDB knows with an age rating and a service in GB */
const knownShow = (id: number) => {
  fakeShow({ id, seasons: [{ airDate: '2020-01-01', episodes: 1 }] });
  onTmdb(`/tv/${id}/content_ratings`, {
    results: [{ iso_3166_1: 'GB', rating: '15' }],
  });
  onTmdb(`/tv/${id}/watch/providers`, {
    id,
    results: { GB: { flatrate: [offer(1, 'Service A')] } },
  });
};

describe("a series page's reads, one TMDB call", () => {
  it('shares one call between the details, age rating, IMDb id and services read together', async () => {
    knownShow(7001);
    resetRequests();

    const [details, rating, providers, imdb] = await Promise.all([
      request('/series/7001'),
      request('/series/7001/content-rating?region=GB'),
      request('/series/7001/watch-providers?region=GB'),
      request('/series/7001/rating'),
    ]);

    expect(details.status).toBe(200);
    expect(await rating.json()).toBe('15');
    expect(
      ((await providers.json()) as Array<{ name: string }>).map((p) => p.name),
    ).toEqual(['Service A']);
    expect(await imdb.json()).toBeNull();
    expect(tmdbCalls().map((url) => url.pathname)).toEqual(['/3/tv/7001']);
  });

  it("answers another region's rating from the same copy", async () => {
    knownShow(7002);
    await request('/series/7002/content-rating?region=GB');
    resetRequests();

    expect(
      await (await request('/series/7002/content-rating?region=US')).json(),
    ).toBeNull();
    expect(tmdbCalls()).toEqual([]);
  });

  it('reads on its own when the first read fails, without waiting out the others', async () => {
    onTmdb('/tv/7003', { status_message: 'boom' }, { status: 500 });
    resetRequests();
    const started = Date.now();

    const answers = await Promise.all([
      request('/series/7003'),
      request('/series/7003/content-rating?region=GB'),
    ]);

    expect(answers.map((answer) => answer.status)).toEqual([500, 500]);
    // Well under the 2.5 s a read waits for another's copy
    expect(Date.now() - started).toBeLessThan(2000);
  });
});
