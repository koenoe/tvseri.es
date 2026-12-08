import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../_lib/testing/appCall';
import { expectContract } from '../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const search = (q: string, viewer?: string | null) =>
  GET(appRequest(`/search?q=${encodeURIComponent(q)}`, { viewer }), undefined);

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const searched = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([url]) => new URL(String(url)))
    .filter((url) => url.pathname === '/search');

describe('GET /api/app/search', () => {
  it('answers series and people as the overlay draws them, the best match’s block first', async () => {
    const res = await search('  Brian   COX ');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.query).toBe('brian cox');
    expect(body.first).toBe('people');
    expect(body.status).toBeNull();
    expect(body.people[0]).toEqual({
      id: 1248,
      image:
        'https://image.tmdb.org/t/p/w600_and_h900_bestv2/scSjbFCTRngXlkJRoKptM5kQGw7.jpg',
      knownFor: 'Troy, The Bourne Supremacy',
      name: 'Brian Cox',
      role: 'Actor',
    });
    expect(body.people[2].role).toBe('Producer');
    expect(body.series[0]).toEqual({
      hasAired: true,
      id: 70726,
      poster:
        'https://image.tmdb.org/t/p/w300_and_h450_bestv2/kzD9FAuLpTodatDYcPZmMTwHgIw.jpg',
      title: 'Brian Cox: Life of a Universe',
      year: '2017',
    });
    expect(searched().map((url) => url.searchParams.get('q'))).toEqual([
      'brian cox',
    ]);
    await expectContract('search', 'results', body);
  });

  it('answers signed out too, kept by the CDN as the web’s search is', async () => {
    const res = await search('the bear', null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=604800, stale-while-revalidate=86400',
    );
    expect((await res.json()).series[0].title).toBe('The Bear');
  });

  it('says so when nothing is found', async () => {
    const res = await search('zzzz');
    const body = await res.json();
    expect(body).toEqual({
      first: 'series',
      people: [],
      query: 'zzzz',
      series: [],
      status: 'Nothing for “zzzz”',
    });
    await expectContract('search', 'nothing', body);
  });

  it('asks nothing for an empty query', async () => {
    const res = await search('   ');
    expect(await res.json()).toEqual({
      first: 'series',
      people: [],
      query: '',
      series: [],
      status: null,
    });
    expect(searched()).toEqual([]);
  });

  it('cuts a pasted query to what the API accepts', async () => {
    await search(`the bear ${'x'.repeat(200)}`);
    expect(searched()[0]?.searchParams.get('q')).toHaveLength(100);
  });

  it('is a failed read when the API fails, so the app keeps its last answer', async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({}, { status: 500 }));
    const res = await search('the bear');
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});
