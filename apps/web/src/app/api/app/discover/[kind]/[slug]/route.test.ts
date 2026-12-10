import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const landing = (kind: string, slug: string) =>
  GET(
    appRequest(`/discover/${kind}/${slug}`, { viewer: null }),
    paramsOf({ kind, slug }),
  );

/** The stub answers 503 for every API path `pattern` matches */
function failing(pattern: RegExp) {
  const stub = vi.mocked(fetch).getMockImplementation();
  vi.mocked(fetch).mockImplementation((input, init) =>
    pattern.test(new URL(String(input)).pathname)
      ? Promise.resolve(Response.json({}, { status: 503 }))
      : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
  );
}

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const OUTAGE = 'public, s-maxage=30, stale-while-revalidate=86400';
const SHORT = 'public, s-maxage=86400, stale-while-revalidate=21600';
const MEDIUM = 'public, s-maxage=604800, stale-while-revalidate=86400';

type Section = Readonly<{
  failed: boolean;
  kind: string;
  shows: ReadonlyArray<{ id: number }>;
  tabs: ReadonlyArray<{ shows: ReadonlyArray<{ id: number }> }>;
  picks: ReadonlyArray<{ show: { id: number } }>;
  title: string;
}>;

const headings = (sections: ReadonlyArray<Section>) =>
  sections.map(({ kind, title }) => [kind, title]);

/** Every poster a section draws at first paint: a switch on its first tab */
const posterIds = (section: Section) => [
  ...section.shows.map(({ id }) => id),
  ...(section.tabs[0]?.shows ?? []).map(({ id }) => id),
  ...section.picks.map(({ show }) => show.id),
];

/** No series twice down the page as the web first paints it */
function expectNoRepeats(sections: ReadonlyArray<Section>) {
  const seen = new Set<number>();
  for (const section of sections.filter(({ kind }) => kind !== 'ranked')) {
    const own = new Set(posterIds(section));
    for (const id of own) {
      expect(seen.has(id), `${section.title} repeats ${id}`).toBe(false);
    }
    for (const id of own) {
      seen.add(id);
    }
  }
}

describe('GET /api/app/discover/:kind/:slug', () => {
  it('answers 404 for a kind without landings, or a slug that is none', async () => {
    for (const [kind, slug] of [
      ['person', 'x'],
      ['genre', 'nope'],
      ['theme', 'nope'],
      ['network', 'nope'],
      ['decade', '1890s'],
      ['country', 'GB'],
      ['country', 'zz'],
      ['language', 'zz'],
      ['duration', 'forever'],
    ]) {
      const res = await landing(kind as string, slug as string);
      expect(res.status, `${kind}/${slug}`).toBe(404);
    }
  });

  describe('theme', () => {
    it('answers the hero with its Start here tile, then the sections in the page’s order', async () => {
      const res = await landing('theme', 'dystopia');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(MEDIUM);
      const body = await res.json();
      expect(body.hero).toMatchObject({
        chipsHeading: 'Often tagged with',
        crumb: 'Themes',
        crumbTarget: null,
        facts: [],
        line: '',
        // every item the web draws, its desktop-only "Mostly" too
        meta: [
          { icon: 'tag', text: 'Theme' },
          { icon: 'season', text: '146 series' },
          { icon: 'variantFilmStrip', text: 'Mostly Sci-Fi & Fantasy, Drama' },
        ],
        title: 'Dystopia',
      });
      expect(body.hero.chips[0].target).toEqual({
        kind: 'theme',
        slug: 'post-apocalyptic',
      });
      expect(body.hero.spotlight).toMatchObject({
        backdrop: expect.stringMatching(/^https:\/\//),
        id: expect.any(Number),
        kicker: 'Start here',
        reason: expect.any(String),
      });
      expect(body.hero.spotlight.meta[0].icon).toBe('calendar');
      expect(headings(body.sections)).toEqual([
        ['start', 'Where to start'],
        ['row', 'The best dystopias'],
        ['switch', 'Next door to dystopia'],
      ]);
      expect(body.sections[1]).toMatchObject({
        icon: 'star',
        subtitle: 'Highest rated, 300+ votes',
      });
      expect(body.sections[2].switchLabel).toBe('Shares the tag');
      // the tile's series is a row of its own (`themeRows`): never again below
      expectNoRepeats([
        {
          failed: false,
          kind: 'row',
          picks: [],
          shows: [{ id: body.hero.spotlight.id }],
          tabs: [],
          title: 'Start here',
        },
        ...body.sections,
      ]);
      expect(body.end).toEqual({
        line: 'Follow another theme next.',
        title: 'That’s dystopia',
      });
      await expectContract('discover-landing', 'theme', body);
    });

    it('keeps the tile without its logo, for the outage life, when its series can’t be read', async () => {
      // Black Mirror, the stub's Start here tile for dystopia
      failing(/^\/series\/100045$/);
      const res = await landing('theme', 'dystopia');
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(body.hero.spotlight).toMatchObject({
        id: 100045,
        logo: '',
        logoRatio: null,
        title: 'Black Mirror',
      });
    });

    it('keeps the hero title-led and only the outage life when the tile can’t be read', async () => {
      failing(/^\/discover$/);
      const res = await landing('theme', 'dystopia');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(body.hero.spotlight).toBeNull();
      expect(body.hero.title).toBe('Dystopia');
    });
  });

  describe('network', () => {
    it('answers the wordmark hero with its tile, then the rows in the page’s order', async () => {
      const res = await landing('network', 'hbo');
      expect(res.status).toBe(200);
      // the tile's date and popularity are `short` reads
      expect(res.headers.get('cache-control')).toBe(SHORT);
      const body = await res.json();
      expect(body.ground).toBe('#0e0e10');
      expect(body.hero).toMatchObject({
        chips: [],
        crumb: 'Networks',
        crumbTarget: { kind: 'network', slug: null },
        // the phone's line
        line: 'Prestige drama since The Sopranos.',
        title: 'HBO',
      });
      expect(body.hero.logo).toMatchObject({
        ratio: expect.any(Number),
        src: expect.stringMatching(/^https:\/\//),
      });
      expect(body.hero.meta.map(({ icon }: { icon: string }) => icon)).toEqual([
        'globe',
        'season',
        'calendar',
      ]);
      expect(body.hero.meta[1].text).toBe('381 series');
      expect(body.hero.spotlight).toMatchObject({
        kicker: expect.any(String),
        reason: expect.any(String),
        title: expect.any(String),
      });
      expect(headings(body.sections)).toEqual([
        ['switch', 'The best of HBO'],
        ['row', 'Still running'],
        ['row', 'HBO originals'],
      ]);
      expect(body.sections[0].switchLabel).toBe('By decade');
      expect(body.sections[2]).toMatchObject({
        icon: 'variantFilmStrip',
        subtitle: expect.stringMatching(/^First aired on HBO/),
      });
      expectNoRepeats([
        {
          failed: false,
          kind: 'row',
          picks: [],
          shows: [{ id: body.hero.spotlight.id }],
          tabs: [],
          title: 'tile',
        },
        ...body.sections,
      ]);
      expect(body.end).toEqual({
        line: 'Try another network next.',
        title: 'That’s HBO',
      });
      await expectContract('discover-landing', 'network', body);
    });

    it('answers its rows failed in their place while the facts are down, for the outage life', async () => {
      // the stub's BBC One facts are always down (`__landing-down.ts`)
      const res = await landing('network', 'bbc-one');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(
        body.sections.map(
          ({ failed, title }: { failed: boolean; title: string }) => [
            title,
            failed,
          ],
        ),
      ).toEqual([
        ['The best of BBC One', true],
        ['Still running', true],
        ['BBC One originals', true],
      ]);
    });
  });

  describe('decade', () => {
    it('answers the years, the count and Missed by most; the landscape is the web’s own', async () => {
      const res = await landing('decade', '2010s');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(MEDIUM);
      const body = await res.json();
      expect(body.hero).toMatchObject({
        chips: [],
        crumb: 'Decades',
        crumbTarget: { kind: 'decade', slug: null },
        facts: [],
        logo: null,
        meta: [
          { icon: 'calendar', text: '2010 to 2019' },
          // the web's cap (`formatShows`)
          { icon: 'season', text: '20,000+ series' },
        ],
        spotlight: null,
        title: '2010s',
      });
      expect(body.ground).toMatch(/^#[0-9a-f]{6}$/);
      expect(headings(body.sections)).toEqual([['row', 'Missed by most']]);
      expect(body.sections[0]).toMatchObject({
        icon: 'eye',
        subtitle: 'Rated as well, seen by a fraction',
      });
      expect(body.end).toEqual({
        line: 'Try another decade next.',
        title: 'That’s the 2010s',
      });
      await expectContract('discover-landing', 'decade', body);
    });

    it('answers Missed by most failed and only the outage life while the API is down', async () => {
      failing(/^\/discover(\/landing)?/);
      const res = await landing('decade', '2010s');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(body.hero.meta).toEqual([
        { icon: 'calendar', text: '2010 to 2019' },
      ]);
      expect(body.sections).toMatchObject([
        { failed: true, kind: 'row', shows: [], title: 'Missed by most' },
      ]);
    });
  });

  describe('language', () => {
    it('answers the native title, the count and Start here; the title wall is the web’s own', async () => {
      const res = await landing('language', 'ja');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(MEDIUM);
      const body = await res.json();
      expect(body.hero).toMatchObject({
        crumb: 'Languages',
        crumbTarget: { kind: 'language', slug: null },
        meta: [
          { icon: 'language', text: 'Japanese' },
          { icon: 'season', text: '16,900 series' },
        ],
        spotlight: null,
        title: '日本語',
      });
      expect(headings(body.sections)).toEqual([['row', 'Start here']]);
      expect(body.sections[0]).toMatchObject({
        icon: 'user',
        subtitle: 'Most rated',
      });
      expect(body.end).toEqual({
        line: 'Try another language next.',
        title: 'That’s Japanese',
      });
      await expectContract('discover-landing', 'language', body);
    });
  });

  describe('country', () => {
    it('answers the name, Where to start, Made for and New from in the phone’s words', async () => {
      const res = await landing('country', 'gb');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(MEDIUM);
      const body = await res.json();
      expect(body.hero).toMatchObject({
        crumb: 'Countries',
        crumbTarget: { kind: 'country', slug: null },
        meta: [
          { icon: 'globe', text: 'GB' },
          { icon: 'season', text: '7,240 series' },
          { icon: 'language', text: 'Mostly in English' },
        ],
        spotlight: null,
        title: 'United Kingdom',
      });
      expect(headings(body.sections)).toEqual([
        ['start', 'Where to start'],
        ['switch', 'Made for'],
        ['row', 'New from the UK'],
      ]);
      expect(body.sections[0].id).toBe('country-start');
      // the country's own kicker and a network for the second fact
      expect(
        body.sections[0].picks.map(({ kicker }: { kicker: string }) => kicker),
      ).toContain('One weekend');
      expect(body.sections[0].picks[0].meta[1].icon).toBe('variantTv');
      expect(body.sections[1]).toMatchObject({ switchLabel: 'Broadcaster' });
      expect(
        body.sections[1].tabs.map(({ name }: { name: string }) => name),
        // the stub has too few Channel 4 series for a tab, as on the web
      ).toEqual(['BBC One', 'ITV1']);
      expect(body.sections[2]).toMatchObject({
        icon: 'calendar',
        subtitle: 'First aired in the last 3 years',
      });
      expectNoRepeats(body.sections.slice(1));
      expect(body.end).toEqual({
        line: 'Try another country next.',
        title: 'That’s the United Kingdom',
      });
      await expectContract('discover-landing', 'country', body);
    });
  });

  describe('duration', () => {
    it('answers the length, its range, its exact count and the first page of its series', async () => {
      const res = await landing('duration', 'under-6-hours');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(MEDIUM);
      const body = await res.json();
      expect(body.ground).toBe('#1c2223');
      expect(body.hero).toMatchObject({
        crumb: 'Duration',
        // the crumb goes back to the hub's lens: the app's own tab
        crumbTarget: null,
        line: 'Miniseries under six hours in all.',
        spotlight: null,
        title: 'Under 6 hours',
      });
      expect(body.hero.meta[0]).toEqual({ icon: 'clock', text: 'Under 6 h' });
      expect(body.hero.meta[1]).toMatchObject({
        icon: 'season',
        text: expect.stringMatching(/^[\d,]+\+? miniseries$/),
      });
      expect(headings(body.sections)).toEqual([['grid', 'All series']]);
      expect(body.sections[0].shows.length).toBeGreaterThanOrEqual(3);
      expect(body.end).toEqual({
        line: 'Try another length next.',
        title: 'That’s under 6 hours',
      });
      await expectContract('discover-landing', 'duration', body);
    });

    it('answers the grid failed and only the outage life while the lengths can’t be read', async () => {
      failing(/^\/duration/);
      const res = await landing('duration', 'under-6-hours');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(body.hero.meta).toEqual([{ icon: 'clock', text: 'Under 6 h' }]);
      expect(body.sections).toMatchObject([
        { failed: true, kind: 'grid', shows: [], title: 'All series' },
      ]);
    });
  });

  describe('genre', () => {
    it('answers the hero and sections in the page’s order, with its words', async () => {
      const res = await landing('genre', 'crime');
      expect(res.status).toBe(200);
      // Trending is a `short` read
      expect(res.headers.get('cache-control')).toBe(SHORT);
      const body = await res.json();
      expect(body.kind).toBe('genre');
      expect(body.ground).toMatch(/^#[0-9a-f]{6}$/);
      expect(body.hero).toMatchObject({
        chipsHeading: '',
        crumb: 'Genres',
        crumbTarget: null,
        facts: [
          { caption: 'series on TMDB', value: '10,927' },
          { caption: 'are also Drama', value: '71%' },
          { caption: 'started in the 2010s', value: '3,180' },
          { caption: 'new in the last year', value: '1,040' },
        ],
        // the phone's words for the genres it is often with
        meta: [
          { icon: 'season', text: '10,927 series' },
          { icon: 'tag', text: 'With Drama, Mystery' },
        ],
        spotlight: null,
        title: 'Crime',
      });
      expect(body.hero.line).not.toBe('');
      expect(body.hero.chips[0]).toEqual({
        label: 'Detectives',
        target: { kind: 'theme', slug: 'detectives' },
      });
      expect(headings(body.sections)).toEqual([
        ['row', 'Trending in Crime'],
        ['start', 'Where to start'],
        ['switch', 'Crime by kind'],
        // the stub has no crime from the last 12 months the kinds don't
        // show: New in crime steps aside, as on the web
        ['ranked', 'The 22 best crime series'],
      ]);
      const [trending, start, kind] = body.sections;
      expect(trending).toMatchObject({
        icon: 'trending',
        subtitle: 'This week on TMDB',
      });
      expect(trending.shows).toHaveLength(5);
      expect(start.picks[0].kicker).toBe('A night');
      expect(kind.switchLabel).toBe('Kind of crime');
      expect(kind.tabs[0].name).toBe('Detectives');
      expectNoRepeats(body.sections);
      expect(body.end).toEqual({
        line: 'Try another genre next.',
        title: 'That’s the best of crime',
      });
      await expectContract('discover-landing', 'genre', body);
    });

    it('keeps the page with its failed hero facts only for the outage life', async () => {
      // the stub's western facts are always down (`__landing-down.ts`)
      const res = await landing('genre', 'western');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(body.hero.facts).toEqual([]);
      const kind = body.sections.find(
        ({ id }: { id: string }) => id === 'kind',
      );
      expect(kind).toMatchObject({ failed: true, kind: 'switch', tabs: [] });
    });
  });
});
