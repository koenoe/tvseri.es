import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const get = (id: string, ifNoneMatch?: string, viewer?: string | null) =>
  GET(appRequest(`/series/${id}`, { ifNoneMatch, viewer }), paramsOf({ id }));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const apiPaths = () =>
  vi.mocked(fetch).mock.calls.map(([url]) => new URL(String(url)).pathname);

describe('GET /api/app/series/:id', () => {
  it('answers the series page as it is for everyone, from the page’s cached reads', async () => {
    const res = await get('136315');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=21600',
    );
    const body = await res.json();
    expect(body.id).toBe(136315);
    expect(body.title).toBe('The Bear');
    expect(body.facts.slice(1, 2)).toEqual(['5 seasons']);
    // each fact with its kind, for its icon (`HeroMeta`)
    expect(body.meta).toEqual(
      body.facts.map((text: string, index: number) => ({
        kind: ['date', 'seasons', 'genres'][index],
        text,
      })),
    );
    expect(body.seasons.map((season: { name: string }) => season.name)).toEqual(
      ['Season 1', 'Season 2', 'Season 3', 'Season 4', 'Season 5'],
    );
    expect(body.seasons[0].sub).toMatch(/· 8 episodes$/);
    // the menu's state for everyone: none about a viewer, so a done season reads plain
    expect(body.seasons[0]).toMatchObject({
      label: 'Season 1, 8 episodes',
      state: '',
      tone: 'default',
    });
    // the Information block's logo, drawn white (a silhouette)
    expect(body.network).toEqual({
      id: expect.any(Number),
      logo: expect.stringMatching(/^https:\/\//),
      name: 'Hulu',
      silhouette: true,
    });
    expect(body.information).toContainEqual({
      label: 'Episodes',
      value: expect.stringMatching(/^5 seasons · 47 episodes/),
    });
    // the page's reads, no others (the viewer's are /me's)
    expect(new Set(apiPaths())).toEqual(
      new Set([
        '/config',
        '/series/136315',
        '/series/136315/credits',
        '/series/136315/keywords',
        '/series/136315/rating',
        '/series/136315/recommendations',
        '/series/136315/runtimes',
      ]),
    );
    await expectContract('series', 'the-bear', body);
  });

  it('answers signed out the same, for the CDN to keep, asking nothing about a viewer', async () => {
    const signedIn = await (await get('136315')).json();
    vi.mocked(fetch).mockClear();
    const res = await get('136315', undefined, null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=21600',
    );
    expect(res.headers.get('vary')).toBe('x-client-platform, x-client-version');
    expect(await res.json()).toEqual(signedIn);
    expect(apiPaths().filter((path) => /\/(me|user)\//.test(path))).toEqual([]);
  });

  it('is 401 for a token it can’t accept, so the app refreshes it', async () => {
    authClient.verify.mockResolvedValue({ aud: 'website', subject: {} });
    const res = await get('136315');
    expect(res.status).toBe(401);
  });

  it('is a 304 for the app that already holds the answer', async () => {
    const first = await get('136315');
    const etag = first.headers.get('etag') ?? '';
    const again = await get('136315', etag);
    expect(again.status).toBe(304);
    expect(again.headers.get('etag')).toBe(etag);
  });

  it('answers specials last in the season menu', async () => {
    const body = await (await get('900006')).json();
    expect(body.seasons.map((season: { name: string }) => season.name)).toEqual(
      ['Season 1', 'Season 2', 'Specials'],
    );
  });

  it('answers a network logo that can’t be drawn white as no silhouette (the web’s light chip)', async () => {
    const body = await (await get('900006')).json();
    expect(body.network).toMatchObject({ name: 'ABC', silhouette: false });
  });

  it('answers an airing season’s next episode and an announced season’s year in the menu, as the web does signed out', async () => {
    const body = await (await get('900001')).json();
    const pink = body.seasons.filter(
      (season: { tone: string }) => season.tone === 'pink',
    );
    expect(pink.length).toBeGreaterThan(0);
    for (const season of pink) {
      expect(season.state).toMatch(/^(E\d+( \w{3})?|\d{4})$/);
    }
    await expectContract('series', 'airing', body);
  });

  it.each(['abc', '0', '01', '12345678901'])(
    'is 404 for %s without asking the API for a series',
    async (id) => {
      const res = await get(id);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'NotFound' });
      expect(apiPaths().filter((path) => path.startsWith('/series'))).toEqual(
        [],
      );
    },
  );

  it('is 404 for a series the API doesn’t know', async () => {
    const res = await get('999999');
    expect(res.status).toBe(404);
  });

  it('is a failed read, not a page, when the series can’t be read', async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({}, { status: 503 }));
    const res = await get('136315');
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});
