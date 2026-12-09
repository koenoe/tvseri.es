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
