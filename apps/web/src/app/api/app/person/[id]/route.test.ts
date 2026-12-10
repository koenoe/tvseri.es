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

const get = (id: string, viewer?: string | null) =>
  GET(appRequest(`/person/${id}`, { viewer }), paramsOf({ id }));

const apiPaths = () =>
  vi.mocked(fetch).mock.calls.map(([url]) => new URL(String(url)).pathname);

/** The stub API, with the reads whose path ends in `part` answering `answer` */
function failing(part: RegExp, answer: () => Response) {
  const stub = vi.mocked(fetch).getMockImplementation();
  vi.mocked(fetch).mockImplementation((input, init) =>
    part.test(new URL(String(input)).pathname)
      ? Promise.resolve(answer())
      : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
  );
}

const OUTAGE_LIFE = 'public, s-maxage=30, stale-while-revalidate=86400';

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/person/:id', () => {
  it('answers the person page as it is for everyone, in the web page’s words', async () => {
    const res = await get('17419');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=21600',
    );
    const body = await res.json();
    expect(body).toMatchObject({
      id: 17419,
      lifeYears: null,
      name: 'Bryan Cranston',
      nameFit: 4.88,
      path: '/person/17419/bryan-cranston',
    });
    expect(body.biography).toMatch(/^Bryan Lee Cranston/);
    // the sidebar's facts: born with the age, the place, the occupation
    expect(body.facts).toEqual([
      { icon: 'calendar', text: 'Born Mar 7, 1956 (age 70)' },
      { icon: 'pin', text: 'Hollywood, Los Angeles' },
      { icon: 'briefcase', text: expect.stringMatching(/^Actor, /) },
    ]);
    expect(body.links.imdb).toBe('https://www.imdb.com/name/nm0186505/');
    expect(body.links.socials[0]).toEqual({
      kind: 'instagram',
      label: 'Bryan Cranston on Instagram',
      url: 'https://www.instagram.com/bryancranston/',
    });
    // Wikidata's lines, the spouse linked when TMDB knows them
    expect(body.family.spouse).toMatchObject({
      person: { name: expect.any(String) },
      years: expect.stringMatching(/^ since \d{4}$/),
    });
    expect(body.family.awards).toMatch(/Emmys?/);

    expect(body.knownFor.state).toBe('ok');
    expect(body.knownFor.items.length).toBeLessThanOrEqual(5);
    const kinds = new Set(
      body.knownFor.items.map((item: { kind: string }) => item.kind),
    );
    expect(kinds).toEqual(new Set(['series', 'film']));

    expect(body.career.state).toBe('ok');
    expect(body.career.all).toMatch(/^All \d+$/);
    const chart = body.career.chart;
    expect(chart.key).toBe(true);
    expect(chart.marker).toMatchObject({ died: false, label: 'Today' });
    // every position is a share of the track
    for (const row of chart.rows) {
      expect(row.bar.start).toBeGreaterThanOrEqual(0);
      expect(row.bar.end).toBeLessThanOrEqual(100);
      expect(row.label.startsWith(`${row.name}: `)).toBe(true);
    }
    expect(chart.upcoming[0]).toMatchObject({ when: 'In development' });
    expect(chart.guest.count).toBeGreaterThan(0);

    expect(body.series.state).toBe('ok');
    expect(body.series.preview).toBe(6);
    expect(
      body.series.filters.map((filter: { id: string }) => filter.id),
    ).toEqual(['all', 'series', 'guest', 'crew']);
    expect(body.series.filters[0]).toMatchObject({
      count: body.series.rows.length,
      fold: 'all',
      label: 'All',
      showAll: `Show all ${body.series.rows.length} series`,
    });
    expect(body.series.self).toEqual({
      count: 46,
      label: 'As himself',
      summary: '46 talk shows, award shows and documentaries',
    });

    expect(body.collaborators.state).toBe('ok');
    expect(body.collaborators.people.length).toBeLessThanOrEqual(6);
    expect(body.collaborators.people[0]).toMatchObject({
      label: expect.stringMatching(/ series, \d+ episodes$/),
      name: 'Vince Gilligan',
    });

    expect(body.awards.state).toBe('ok');
    expect(body.awards.cards.length).toBeLessThanOrEqual(4);
    expect(body.awards.more).toMatch(/^All \d+$/);
    // the page's reads, no viewer's
    expect(apiPaths().filter((path) => /\/(me|user)\//.test(path))).toEqual([]);
    await expectContract('person', 'cranston', body);
  });

  it('answers signed out the same, for the CDN to keep', async () => {
    const signedIn = await (await get('17419')).json();
    const res = await get('17419', null);
    expect(res.status).toBe(200);
    expect(res.headers.get('vary')).toBe('x-client-platform, x-client-version');
    expect(await res.json()).toEqual(signedIn);
  });

  it('answers a person who has died with the years under the name and the date of death on the chart', async () => {
    const body = await (await get('129101')).json();
    expect(body.lifeYears).toMatch(/^\d{4} – \d{4}$/);
    expect(body.facts[0]).toMatchObject({
      icon: 'calendar',
      text: expect.stringMatching(/^Died /),
    });
    expect(body.career.chart.marker).toMatchObject({
      died: true,
      label: expect.stringMatching(/^Died /),
    });
    expect(body.career.chart.upcoming).toEqual([]);
    await expectContract('person', 'reddick', body);
  });

  it('answers a sparse person: no photo, biography, family or awards, crew credits only', async () => {
    const res = await get('1721838');
    expect(res.status).toBe(200);
    // nothing failed: the page's own life
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=21600',
    );
    const body = await res.json();
    expect(body).toMatchObject({
      biography: '',
      family: { awards: null, children: null, spouse: null },
      image: '',
      lifeYears: null,
      name: 'James Degus',
    });
    expect(body.links).toEqual({
      imdb: 'https://www.imdb.com/name/nm2391834/',
      socials: [],
    });
    expect(body.knownFor).toEqual({ items: [], state: 'absent' });
    expect(body.collaborators).toEqual({ people: [], state: 'absent' });
    expect(body.awards).toEqual({ cards: [], more: null, state: 'absent' });
    expect(body.career.state).toBe('ok');
    // no acting series: no link to the Series filter
    expect(body.career.all).toBeNull();
    expect(body.career.chart.key).toBe(true);
    expect(
      body.series.rows.every((row: { crewOnly: boolean }) => row.crewOnly),
    ).toBe(true);
    expect(body.series.rows[0]).toMatchObject({
      crew: 'Stand in',
      episodes: null,
    });
    expect(body.series.self).toBeNull();
    await expectContract('person', 'degus', body);
  });

  it('answers a person with no TV credit without Career, Series and Collaborators', async () => {
    failing(/\/person\/1721838\/shows$/, () =>
      Response.json({
        counts: {
          acting: 0,
          all: 0,
          behindTheCamera: 0,
          guest: 0,
          self: 0,
          upcoming: 0,
          voice: 0,
        },
        self: [],
        shows: [],
        upcoming: [],
      }),
    );
    const body = await (await get('1721838')).json();
    expect(body.career).toEqual({ all: null, chart: null, state: 'absent' });
    expect(body.series.state).toBe('absent');
    expect(body.collaborators.state).toBe('absent');
  });

  it('answers while Wikidata is down: the family lines leave, Awards failed, for the outage life', async () => {
    failing(/\/family-and-awards$/, () =>
      Response.json({ awards: null, degraded: true, family: null }),
    );
    const res = await get('17419');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(OUTAGE_LIFE);
    const body = await res.json();
    expect(body.family).toEqual({ awards: null, children: null, spouse: null });
    expect(body.awards).toEqual({ cards: [], more: null, state: 'failed' });
    // nothing else changes
    expect(body.knownFor.state).toBe('ok');
    expect(body.career.state).toBe('ok');
    await expectContract('person', 'cranston-wikidata-down', body);
  });

  it.each([
    ['known-for/ranked', 'knownFor'],
    ['career', 'career'],
    ['collaborators', 'collaborators'],
  ])(
    'fails its section alone when its %s read fails, for the outage life',
    async (part, section) => {
      failing(new RegExp(`/person/17419/${part}$`), () =>
        Response.json({}, { status: 503 }),
      );
      const res = await get('17419');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE_LIFE);
      const body = await res.json();
      expect(body[section].state).toBe('failed');
      expect(body.name).toBe('Bryan Cranston');
    },
  );

  it('keeps the IMDb pill from the person when the links can’t be read', async () => {
    failing(/\/external-ids$/, () => Response.json({}, { status: 503 }));
    const res = await get('17419');
    expect(res.headers.get('cache-control')).toBe(OUTAGE_LIFE);
    expect((await res.json()).links).toEqual({
      imdb: 'https://www.imdb.com/name/nm0186505/',
      socials: [],
    });
  });

  it.each(['999999', 'abc', '0'])('is 404 for %s, no person', async (id) => {
    const res = await get(id);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'NotFound' });
  });

  it('is 404 for an adult person, as the web page', async () => {
    failing(/^\/person\/17419$/, () =>
      Response.json({
        character: '',
        id: 17419,
        image: '',
        isAdult: true,
        job: '',
        name: 'Someone',
        numberOfEpisodes: 0,
        slug: 'someone',
      }),
    );
    expect((await get('17419')).status).toBe(404);
  });

  it('is a failed read, not a page, when the person can’t be read', async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({}, { status: 503 }));
    const res = await get('17419');
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});
