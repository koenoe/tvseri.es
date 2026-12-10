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

type Shows = ReadonlyArray<{ id: number }>;

type Section = Readonly<{
  failed: boolean;
  id?: string;
  kind: string;
  neverRepeat?: Readonly<{
    candidates: Shows;
    drops: ReadonlyArray<{
      ids: ReadonlyArray<number>;
      switch: string;
      tab: string;
    }>;
    limit: number;
  }> | null;
  shows: Shows;
  tabs: ReadonlyArray<{ key?: string; shows: Shows }>;
  picks: ReadonlyArray<{ show: { id: number } }>;
  title: Readonly<{ phone: string; wide: string }>;
}>;

/** The words a phone and a wider screen draw */
const both = (wide: string, phone = wide) => ({ phone, wide });

const headings = (sections: ReadonlyArray<Section>) =>
  sections.map(({ kind, title }) => [kind, title.wide]);

/** A meta line as the web draws it at one width */
const metaAt = (
  meta: ReadonlyArray<{ icon: string; text: { phone: string; wide: string } }>,
  width: 'phone' | 'wide',
) =>
  meta.flatMap(({ icon, text }) => (text[width] ? [[icon, text[width]]] : []));

const ids = (shows: Shows) => shows.map(({ id }) => id);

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
      expect(seen.has(id), `${section.title.wide} repeats ${id}`).toBe(false);
    }
    for (const id of own) {
      seen.add(id);
    }
  }
}

/**
 * A row below a switch, as the app redraws it for a pressed tab (the
 * schema's recipe): the first tab reproduces its first paint, and no tab
 * makes it repeat a series of a section above
 */
function expectNeverRepeat(sections: ReadonlyArray<Section>) {
  sections.forEach((section, index) => {
    const plan = section.neverRepeat;
    if (!plan) {
      return;
    }
    const above = sections.slice(0, index);
    const switches = [...new Set(plan.drops.map((drop) => drop.switch))];
    const drawn = (pressed: Readonly<Record<string, string>>) => {
      const dropped = new Set(
        plan.drops
          .filter((drop) => pressed[drop.switch] === drop.tab)
          .flatMap((drop) => drop.ids),
      );
      return ids(plan.candidates)
        .filter((id) => !dropped.has(id))
        .slice(0, plan.limit);
    };
    const first: Record<string, string> = {};
    for (const id of switches) {
      // each switch is a section above, its tabs in the drops' order
      const own = above.find((other) => other.id === id);
      expect(own?.kind, `${id} above ${section.id}`).toBe('switch');
      const tabs = (own?.tabs ?? []).map((tab) => tab.key);
      expect(
        plan.drops.filter((drop) => drop.switch === id).map((drop) => drop.tab),
      ).toEqual(tabs);
      first[id] = tabs[0] ?? '';
    }
    expect(drawn(first)).toEqual(ids(section.shows));
    for (const id of switches) {
      const own = above.find((other) => other.id === id);
      for (const tab of own?.tabs ?? []) {
        const shown = drawn({ ...first, [id]: tab.key ?? '' });
        const elsewhere = new Set([
          ...ids(tab.shows),
          ...above
            .filter(
              (other) => other.kind !== 'switch' && other.kind !== 'ranked',
            )
            .flatMap(posterIds),
        ]);
        expect(
          shown.filter((show) => elsewhere.has(show)),
          `${section.id} under ${tab.key}`,
        ).toEqual([]);
      }
    }
  });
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
        crumbHub: '',
        crumbTarget: null,
        facts: [],
        line: both(''),
        title: 'Dystopia',
      });
      // "Mostly" is the wider screen's
      expect(metaAt(body.hero.meta, 'wide')).toEqual([
        ['tag', 'Theme'],
        ['season', '146 series'],
        ['variantFilmStrip', 'Mostly Sci-Fi & Fantasy, Drama'],
      ]);
      expect(metaAt(body.hero.meta, 'phone')).toEqual([
        ['tag', 'Theme'],
        ['season', '146 series'],
      ]);
      expect(body.hero.chips[0].target).toEqual({
        kind: 'theme',
        slug: 'post-apocalyptic',
      });
      expect(body.hero.spotlight).toMatchObject({
        backdrop: expect.stringMatching(/^https:\/\//),
        id: expect.any(Number),
        kicker: 'Start here',
        reason: expect.any(String),
        // the Watchlist / Seen it control's Finished
        seasons: '7 seasons',
      });
      expect(body.hero.spotlight.meta[0].icon).toBe('calendar');
      // each pick's line, and its episodes only from 768
      expect(body.sections[0].picks[0]).toMatchObject({
        kicker: 'A night',
        meta: [
          { icon: 'calendar', text: both('2022') },
          { icon: 'season', text: both('10 episodes', '') },
          { icon: 'clock', text: both('4h 10m') },
        ],
        why: '10 episodes, 4h 10m in all',
      });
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
      expect(body).toMatchObject({ dotMap: null, glow: null, wash: null });
      expect(body.end).toEqual({
        line: 'Follow another theme next.',
        title: both('That’s dystopia'),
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
      // the tile is there: not its failed card
      expect(body.hero.spotlightFailed).toBe(false);
    });

    it('keeps the hero title-led and only the outage life when the tile can’t be read', async () => {
      failing(/^\/discover$/);
      const res = await landing('theme', 'dystopia');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(body.hero.spotlight).toBeNull();
      // its failed card, not a theme without a tile
      expect(body.hero.spotlightFailed).toBe(true);
      expect(body.hero.title).toBe('Dystopia');
      await expectContract('discover-landing', 'theme-spotlight-failed', body);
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
      // the white wash behind a monochrome logo (`networkLook`)
      expect(body.wash).toEqual({
        colour: '#ffffff',
        fade: 72,
        phone: { height: 360, width: 420, x: 10 },
        strength: 0.08,
        wide: { height: 820, width: 1200, x: 8 },
      });
      expect(body.hero).toMatchObject({
        chips: [],
        crumb: 'Networks',
        crumbTarget: { kind: 'network', slug: null },
        // a phone's line is the short one
        line: both(
          'Prestige drama since The Sopranos. Most of its series are finished stories you can start from the beginning.',
          'Prestige drama since The Sopranos.',
        ),
        title: 'HBO',
      });
      expect(body.hero.logo).toMatchObject({
        keepColours: false,
        ratio: expect.any(Number),
        src: expect.stringMatching(/^https:\/\//),
      });
      // "Since" is the wider screen's
      expect(metaAt(body.hero.meta, 'wide')).toEqual([
        ['globe', 'United States'],
        ['season', '381 series'],
        ['calendar', 'Since 1972'],
      ]);
      expect(metaAt(body.hero.meta, 'phone')).toHaveLength(2);
      expect(body.hero.spotlight).toMatchObject({
        kicker: expect.any(String),
        reason: expect.any(String),
        seasons: '2 seasons',
        title: expect.any(String),
      });
      expect(body.hero.spotlightFailed).toBe(false);
      expect(headings(body.sections)).toEqual([
        ['switch', 'The best of HBO'],
        ['row', 'Still running'],
        ['row', 'HBO originals'],
      ]);
      expect(body.sections[0].switchLabel).toBe('By decade');
      // the rows below the switch redraw for its pressed tab
      expect(body.sections[1].neverRepeat).not.toBeNull();
      expectNeverRepeat(body.sections);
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
        title: both('That’s HBO'),
      });
      await expectContract('discover-landing', 'network', body);
    });

    it('answers the tile failed when it can’t be read, never as no tile', async () => {
      failing(/^\/discover$/);
      const res = await landing('network', 'hbo');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(body.hero.spotlight).toBeNull();
      expect(body.hero.spotlightFailed).toBe(true);
    });

    it('keeps a coloured logo’s colours and washes the page in it (Netflix)', async () => {
      const body = await (await landing('network', 'netflix')).json();
      expect(body.hero.logo.keepColours).toBe(true);
      expect(body.wash).toMatchObject({
        colour: '#e50914',
        strength: 0.3,
        wide: { height: 900, width: 1300, x: 8 },
      });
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
        [both('The best of BBC One'), true],
        [both('Still running'), true],
        [both('BBC One originals'), true],
      ]);
    });
  });

  describe('decade', () => {
    it('answers the years, the count, the landscape and Missed by most', async () => {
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
          { icon: 'calendar', text: both('2010 to 2019') },
          // the web's cap (`formatShows`), from 768
          { icon: 'season', text: both('20,000+ series', '') },
          // how the landscape is sized: a phone's list, the wider treemap
          {
            icon: 'user',
            text: both('Sized by how many people rated them', 'By votes'),
          },
        ],
        spotlight: null,
        title: '2010s',
      });
      expect(body.ground).toMatch(/^#[0-9a-f]{6}$/);
      expect(headings(body.sections)).toEqual([
        ['landscape', 'The decade by attention'],
        ['row', 'Missed by most'],
      ]);
      const [landscape, missed] = body.sections;
      // the eleven most voted, laid out on the server (`layoutTreemap`)
      expect(landscape.landscape).toHaveLength(11);
      expect(landscape.landscape[0]).toMatchObject({
        bar: 100,
        cell: { left: 0, top: 0, votesLine: true },
        kicker: 'Most rated of the decade',
        meta: [
          { icon: 'calendar', text: '2011' },
          { icon: 'variantTv', text: 'HBO' },
          { icon: 'season', text: '8 seasons' },
        ],
        seasons: '8 seasons',
        title: 'Game of Thrones',
        votes: '24,000',
      });
      for (const { cell } of landscape.landscape) {
        expect(cell.left + cell.width).toBeLessThanOrEqual(100.001);
        expect(cell.top + cell.height).toBeLessThanOrEqual(100.001);
      }
      expect(missed).toMatchObject({
        icon: 'eye',
        subtitle: 'Rated as well, seen by a fraction',
      });
      // Missed by most never repeats the landscape's series
      const mapped = new Set(ids(landscape.landscape));
      expect(ids(missed.shows).filter((id) => mapped.has(id))).toEqual([]);
      expect(body.end).toEqual({
        line: 'Try another decade next.',
        title: both('That’s the 2010s'),
      });
      await expectContract('discover-landing', 'decade', body);
    });

    it('answers Missed by most failed and only the outage life while the API is down', async () => {
      failing(/^\/discover(\/landing)?/);
      const res = await landing('decade', '2010s');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(metaAt(body.hero.meta, 'wide')).toEqual([
        ['calendar', '2010 to 2019'],
        ['user', 'Sized by how many people rated them'],
      ]);
      expect(body.sections).toMatchObject([
        { failed: true, kind: 'landscape', landscape: [] },
        { failed: true, kind: 'row', shows: [], title: both('Missed by most') },
      ]);
    });
  });

  describe('language', () => {
    it('answers the native title, the count, the script switch, Start here and the title wall', async () => {
      const res = await landing('language', 'ja');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(MEDIUM);
      const body = await res.json();
      expect(body.hero).toMatchObject({
        crumb: 'Languages',
        crumbTarget: { kind: 'language', slug: null },
        meta: [
          { icon: 'language', text: both('Japanese') },
          { icon: 'season', text: both('16,900 series') },
          { icon: 'variantT', text: both('Titles as they were written', '') },
        ],
        scripts: {
          label: 'Show titles in',
          tabs: [
            { key: 'native', label: '日本語', lang: 'ja' },
            { key: 'romanized', label: 'Rōmaji', lang: 'ja-Latn' },
            { key: 'english', label: 'English', lang: '' },
          ],
        },
        spotlight: null,
        title: '日本語',
        titleLang: 'ja',
      });
      expect(headings(body.sections)).toEqual([
        ['row', 'Start here'],
        ['wall', 'More in Japanese'],
      ]);
      const [start, wall] = body.sections;
      expect(start).toMatchObject({ icon: 'user', subtitle: 'Most rated' });
      // the next eight most rated: never Start here's
      expect(wall.cards).toHaveLength(8);
      const started = new Set(ids(start.shows));
      expect(ids(wall.cards).filter((id) => started.has(id))).toEqual([]);
      expect(wall.cards[0]).toEqual({
        colour: '#9a7550',
        id: 100101,
        meta: [
          { icon: 'calendar', text: both('1998') },
          { icon: 'variantFilmStrip', text: both('Animation', '') },
        ],
        titles: {
          english: {
            lang: 'en',
            other: 'カウボーイビバップ',
            otherLang: 'ja',
            title: 'Cowboy Bebop',
          },
          native: {
            lang: 'ja',
            other: 'Cowboy Bebop',
            otherLang: 'en',
            title: 'カウボーイビバップ',
          },
          romanized: {
            lang: 'ja-Latn',
            other: 'Cowboy Bebop',
            otherLang: 'en',
            title: 'Kaubōi Bibappu',
          },
        },
      });
      expect(body.end).toEqual({
        line: 'Try another language next.',
        title: both('That’s Japanese'),
      });
      await expectContract('discover-landing', 'language', body);
    });

    it('answers the title wall failed, for the outage life, while its titles can’t be read', async () => {
      failing(/^\/series\/romanized-titles$/);
      const res = await landing('language', 'ja');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(body.sections[1]).toMatchObject({
        cards: [],
        failed: true,
        kind: 'wall',
        title: both('More in Japanese'),
      });
    });
  });

  describe('country', () => {
    it('answers the dot map, the name, Where to start, Made for and New from', async () => {
      const res = await landing('country', 'gb');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(MEDIUM);
      const body = await res.json();
      expect(body.hero).toMatchObject({
        crumb: 'Countries',
        crumbTarget: { kind: 'country', slug: null },
        meta: [
          { icon: 'globe', text: both('GB') },
          { icon: 'season', text: both('7,240 series') },
          { icon: 'language', text: both('Mostly in English', '') },
        ],
        // its own language's name is the English one
        nativeName: null,
        spotlight: null,
        title: 'United Kingdom',
      });
      // the web's two windows, as their cells' runs (`dotMapWindow`)
      expect(body.dotMap).toMatchObject({
        phone: { cols: 49, pitch: 8, rows: 52 },
        wide: { cols: 120, pitch: 12, rows: 50 },
      });
      expect(headings(body.sections)).toEqual([
        ['start', 'Where to start'],
        ['switch', 'Made for'],
        ['row', 'New from United Kingdom'],
      ]);
      expect(body.sections[2].title).toEqual(
        both('New from United Kingdom', 'New from the UK'),
      );
      expect(body.sections[0].id).toBe('country-start');
      // the country's own kicker and a network for the second fact
      expect(
        body.sections[0].picks.map(({ kicker }: { kicker: string }) => kicker),
      ).toContain('One weekend');
      // year and network on a phone, the runtime too from 768
      expect(
        body.sections[0].picks[0].meta.map(
          ({ icon, text }: { icon: string; text: { phone: string } }) => [
            icon,
            text.phone !== '',
          ],
        ),
      ).toEqual([
        ['calendar', true],
        ['variantTv', true],
        ['clock', false],
      ]);
      expect(body.sections[0].picks[0].why).toMatch(/episodes/);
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
      expectNeverRepeat(body.sections);
      expect(body.end).toEqual({
        line: 'Try another country next.',
        title: both('That’s United Kingdom', 'That’s the United Kingdom'),
      });
      await expectContract('discover-landing', 'country', body);
    });

    it('answers the name in its own language, with that language', async () => {
      const body = await (await landing('country', 'dk')).json();
      expect(body.hero.nativeName).toEqual({ lang: 'da', text: 'Danmark' });
      expect(body.dotMap).not.toBeNull();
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
        // the crumb opens the hub's Duration section (the app's own tab)
        crumbHub: 'duration',
        crumbTarget: null,
        line: both('Miniseries under six hours in all.'),
        spotlight: null,
        title: 'Under 6 hours',
      });
      expect(body.hero.meta[0]).toEqual({
        icon: 'clock',
        text: both('Under 6 h'),
      });
      expect(body.hero.meta[1].text.wide).toMatch(/^[\d,]+\+? miniseries$/);
      expect(headings(body.sections)).toEqual([['grid', 'All series']]);
      const [grid] = body.sections;
      expect(grid.shows.length).toBeGreaterThanOrEqual(3);
      // each tile's runtime (`toGridShow`); the stub's list is one page
      expect(grid.shows[0].runtime).toMatch(/^\d+h( \d+m)?$/);
      expect(grid.nextCursor).toBeNull();
      expect(body.end).toEqual({
        line: 'Try another length next.',
        title: both('That’s under 6 hours'),
      });
      await expectContract('discover-landing', 'duration', body);
    });

    it('answers the grid failed and only the outage life while the lengths can’t be read', async () => {
      failing(/^\/duration/);
      const res = await landing('duration', 'under-6-hours');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(OUTAGE);
      const body = await res.json();
      expect(body.hero.meta).toEqual([
        { icon: 'clock', text: both('Under 6 h') },
      ]);
      expect(body.sections).toMatchObject([
        { failed: true, kind: 'grid', shows: [], title: both('All series') },
      ]);
    });

    it('carries the cursor to the next page when there is one', async () => {
      const stub = vi.mocked(fetch).getMockImplementation();
      vi.mocked(fetch).mockImplementation(async (input, init) => {
        const res = await (stub?.(input, init) ??
          Promise.reject(new Error('no stub')));
        if (new URL(String(input)).pathname !== '/duration/under-6-hours') {
          return res;
        }
        return Response.json({ ...(await res.json()), nextPage: 2 });
      });
      const body = await (await landing('duration', 'under-6-hours')).json();
      expect(body.sections[0].nextCursor).toBe('2');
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
        crumbHub: '',
        crumbTarget: null,
        facts: [
          { caption: 'series on TMDB', value: '10,927' },
          { caption: 'are also Drama', value: '71%' },
          { caption: 'started in the 2010s', value: '3,180' },
          { caption: 'new in the last year', value: '1,040' },
        ],
        // the genres it is often with, a phone's words its own
        meta: [
          { icon: 'season', text: both('10,927 series') },
          {
            icon: 'tag',
            text: both('Often with Drama and Mystery', 'With Drama, Mystery'),
          },
        ],
        spotlight: null,
        title: 'Crime',
      });
      expect(body.hero.line.wide).not.toBe('');
      expect(body.hero.line.phone).toBe(body.hero.line.wide);
      // the hero's glow from 768, in the lead series' hue (`genreLook`)
      expect(body.glow).toEqual({
        colour: expect.stringMatching(/^#[0-9a-f]{6}$/),
        fade: 60,
        height: 90,
        strength: 0.16,
        width: 70,
        x: 15,
        y: 0,
      });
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
      expect(start.picks[0]).toMatchObject({
        kicker: 'A night',
        why: expect.stringMatching(/in all$/),
      });
      expect(kind.switchLabel).toBe('Kind of crime');
      expect(kind.tabs[0].name).toBe('Detectives');
      expectNoRepeats(body.sections);
      expectNeverRepeat(body.sections);
      expect(body.end).toEqual({
        line: 'Try another genre next.',
        title: both('That’s the best of crime'),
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
