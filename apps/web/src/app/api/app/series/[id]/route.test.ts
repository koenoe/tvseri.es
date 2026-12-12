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

const get = (
  id: string,
  ifNoneMatch?: string,
  viewer?: string | null,
  query = '',
) =>
  GET(
    appRequest(`/series/${id}${query}`, { ifNoneMatch, viewer }),
    paramsOf({ id }),
  );

/** The series in a region the app names (`?region=`) */
const inRegion = (id: string, region: string) =>
  get(id, undefined, undefined, `?region=${region}`);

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
    // each fact with its kind and its icon by name (`HeroMeta`)
    expect(body.meta).toEqual([
      { icon: 'calendar', kind: 'date', text: '2022' },
      { icon: 'season', kind: 'seasons', text: '5 seasons' },
      { icon: 'tag', kind: 'genres', text: 'Drama, Comedy' },
    ]);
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
      parts: [{ target: null, text: expect.any(String) }],
      value: expect.stringMatching(/^5 seasons · 47 episodes/),
    });
    expect(body.website).toBe('https://www.hulu.com/series/the-bear');
    expect(body.nextSeason).toBeNull();
    // the page's reads, no others (the viewer's are /me's)
    expect(new Set(apiPaths())).toEqual(
      new Set([
        '/config',
        '/series/136315',
        '/series/136315/binge',
        '/series/136315/content-rating',
        '/series/136315/credits',
        '/series/136315/keywords',
        '/series/136315/rating',
        '/series/136315/recommendations',
        '/series/136315/runtimes',
        '/series/136315/watch-providers',
      ]),
    );
    await expectContract('series', 'the-bear', body);
  });

  it('links each genre, keyword, the country, the languages and the network to its landing, as the page does', async () => {
    const body = await (await get('136315')).json();
    // the hero's genres (`HeroMeta`)
    expect(body.genres).toEqual([
      { target: { kind: 'genre', slug: 'drama' }, text: 'Drama' },
      { target: { kind: 'genre', slug: 'comedy' }, text: 'Comedy' },
    ]);
    // a keyword of a theme's set opens the theme; the rest are plain chips
    expect(body.keywords).toContainEqual({
      target: { kind: 'theme', slug: 'family-dramas' },
      text: 'family business',
    });
    expect(body.keywords).toContainEqual({
      target: { kind: 'theme', slug: 'workplace-comedies' },
      text: 'workplace',
    });
    expect(body.keywords).toContainEqual({ target: null, text: 'restaurant' });
    // Information: the country, each language and the network
    const parts = (label: string) =>
      body.information.find((item: { label: string }) => item.label === label)
        ?.parts;
    expect(parts('Country of origin')).toEqual([
      { target: { kind: 'country', slug: 'us' }, text: 'United States' },
    ]);
    expect(parts('Spoken languages')).toEqual([
      { target: { kind: 'language', slug: 'en' }, text: 'English' },
    ]);
    expect(parts('Network')).toEqual([
      { target: { kind: 'network', slug: 'hulu' }, text: 'Hulu' },
    ]);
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

  it('answers the age rating and the service it streams on in the region the app names', async () => {
    const body = await (await inRegion('136315', 'GB')).json();
    expect(body.contentRating).toEqual({ label: 'Rated 15', value: '15' });
    expect(body.provider).toEqual({
      kind: 'stream',
      label: 'Disney+',
      logo: expect.stringMatching(/^https:\/\/.+ep_prov_disney\.png$/),
      name: 'Disney+',
    });
    await expectContract('series', 'the-bear-gb', body);
  });

  it('answers the web’s default region (US) without one, never the request’s geo country', async () => {
    // `appRequest` sends `x-vercel-ip-country: GB`: a CDN answer can't vary by it
    const body = await (await get('136315')).json();
    expect(body.contentRating).toEqual({
      label: 'Rated TV-MA',
      value: 'TV-MA',
    });
    expect(body.provider).toMatchObject({ label: 'Hulu', name: 'Hulu' });
  });

  it('reads a region in any case, and a malformed one as the default rather than failing the page', async () => {
    const lower = await (await inRegion('136315', 'gb')).json();
    expect(lower.contentRating).toEqual({ label: 'Rated 15', value: '15' });
    for (const region of ['GBR', '419', '%20', '']) {
      const res = await inRegion('136315', region);
      expect(res.status).toBe(200);
      expect((await res.json()).contentRating?.value).toBe('TV-MA');
    }
  });

  it('answers no rating and no service where the series has neither', async () => {
    const body = await (await inRegion('136315', 'XX')).json();
    expect(body.contentRating).toBeNull();
    expect(body.provider).toBeNull();
  });

  it('still answers the page when the rating and the service can’t be read', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      /\/(content-rating|watch-providers)/.test(String(input))
        ? Promise.resolve(Response.json({}, { status: 503 }))
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await inRegion('136315', 'GB');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.title).toBe('The Bear');
    expect(body.contentRating).toBeNull();
    expect(body.provider).toBeNull();
  });

  it.each([
    'content-rating',
    'watch-providers',
    'credits',
    'keywords',
    'rating',
    'recommendations',
    'runtimes',
  ])(
    'keeps the page only for the outage life when its %s can’t be read',
    async (part) => {
      const stub = vi.mocked(fetch).getMockImplementation();
      vi.mocked(fetch).mockImplementation((input, init) =>
        new URL(String(input)).pathname.endsWith(`/${part}`)
          ? Promise.resolve(Response.json({}, { status: 503 }))
          : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
      );
      const res = await inRegion('136315', 'GB');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(
        'public, s-maxage=30, stale-while-revalidate=86400',
      );
      // and says so, so the app keeps a whole copy it holds
      expect((await res.json()).degraded).toBe(true);
    },
  );

  it('answers a whole page as not degraded, its cast and recommendations as read', async () => {
    const body = await (await inRegion('136315', 'GB')).json();
    expect(body.degraded).toBe(false);
    expect(body.castFailed).toBe(false);
    expect(body.recommendationsFailed).toBe(false);
  });

  it('marks the cast and the recommendations failed when they can’t be read, never "none"', async () => {
    const { OUTAGE_IDS } = await import(
      '../../../../../../e2e/stub-api/fixtures/show-outage.ts'
    );
    const res = await inRegion(String(OUTAGE_IDS.sections), 'GB');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cast).toBeNull();
    expect(body.castFailed).toBe(true);
    expect(body.recommendations).toEqual([]);
    expect(body.recommendationsFailed).toBe(true);
    expect(body.degraded).toBe(true);
    await expectContract('series', 'sections-outage', body);
  });

  it('answers the series’ size in the progress line’s place with the empty bar, as the web draws it signed out', async () => {
    const body = await (await get('136315')).json();
    expect(body.progress).toEqual({
      aired: 100,
      airing: false,
      facts: ['47 episodes', '26h 51m in all'],
      label: 'Watch history: 47 episodes · 26h 51m in all',
    });
  });

  it('answers an airing season’s tick on the bar, its aired episodes in the size line', async () => {
    const body = await (await get('900001')).json();
    expect(body.progress).toEqual({
      aired: expect.closeTo(87.23, 2),
      airing: true,
      facts: ['41 episodes', '23h 30m in all'],
      label: 'Watch history: 41 episodes · 23h 30m in all',
    });
  });

  it('answers every episode and the premiere before anything airs', async () => {
    const body = await (await get('900005')).json();
    expect(body.progress).toEqual({
      aired: 0,
      airing: true,
      facts: ['6 episodes', 'S01 Sun Nov 15'],
      label: 'Watch history: 6 episodes · S01 Sun Nov 15',
    });
    await expectContract('series', 'unreleased', body);
  });

  it('answers the "Seen … before?" card’s words for a series that has aired', async () => {
    const body = await (await get('136315')).json();
    expect(body.prompt).toEqual({
      finished: 'Finished it all',
      label: 'Where are you in this series?',
      notNow: 'Not now',
      question: 'Seen The Bear before?',
      starting: 'Just starting',
      upTo: 'I’m up to…',
    });
  });

  it('answers no "Seen … before?" card before the premiere: nobody has seen it', async () => {
    const body = await (await get('900005')).json();
    expect(body.prompt).toBeNull();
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

  it('answers Information’s next-season confidence meter and reason when unconfirmed, and null once dated', async () => {
    const estimated = await (await get('930001')).json();
    expect(estimated.nextSeason).toEqual({
      confidence: 'low',
      reason: expect.stringMatching(/^Low confidence · /),
    });
    await expectContract('series', 'next-season', estimated);
    const noEstimate = await (await get('930002')).json();
    expect(noEstimate.nextSeason).toEqual({
      confidence: null,
      reason: expect.stringMatching(/\S/),
    });
    const dated = await (await get('930003')).json();
    expect(dated.nextSeason).toBeNull();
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
