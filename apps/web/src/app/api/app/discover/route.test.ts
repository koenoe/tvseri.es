import type { AppDiscover } from '@tvseri.es/schemas';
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

const discover = (viewer?: string | null, region = 'GB') =>
  GET(appRequest(`/discover?region=${region}`, { viewer }), undefined);

/** The stub answers 503 for every API path `failing` matches */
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

type Section = AppDiscover['sections'][number];

/** The answer's section of `kind` (the test fails without it) */
function sectionOf(body: AppDiscover, kind: Section['kind']): Section {
  const found = body.sections.find((section) => section.kind === kind);
  if (!found) {
    throw new Error(`no ${kind} section`);
  }
  return found;
}

/** The hub's answer, as the app reads it */
const hub = async (region?: string): Promise<AppDiscover> =>
  (await discover(null, region)).json();

const OUTAGE = 'public, s-maxage=30, stale-while-revalidate=86400';
const SHORT = 'public, s-maxage=86400, stale-while-revalidate=21600';

describe('GET /api/app/discover', () => {
  it('answers the web’s sections in the web’s order, with its words', async () => {
    const res = await discover(null);
    expect(res.status).toBe(200);
    // Go deeper and the favourites are the web's `short` reads
    expect(res.headers.get('cache-control')).toBe(SHORT);
    const body: AppDiscover = await res.json();
    expect(body.title).toBe('Discover');
    expect(body.subtitle).toBe(
      'Six ways into every series, and our all-time favourites. Every tile opens its own page.',
    );
    expect(body.region).toBe('Streaming in the United Kingdom');
    expect(body.updated).toMatch(/^Updated [A-Z][a-z]{2} \d{1,2}$/);
    expect(
      body.sections.map(({ kind, title }: Section) => [kind, title]),
    ).toEqual([
      ['duration', 'Duration'],
      ['favourites', 'All-time favourites'],
      ['go-deeper', 'Go deeper'],
      ['decade', 'Decade'],
      ['where', 'Country and language'],
      ['network', 'Network'],
      ['theme', 'Theme'],
      ['genre', 'Genre'],
    ]);
    expect(body.sections.every(({ failed }: Section) => !failed)).toBe(true);
    // the web words Duration per width
    expect(sectionOf(body, 'duration').description).toEqual({
      phone: 'Shortest first; a wider tile is a longer watch.',
      wide: 'Four lengths on one ruler, shortest first; a wider tile is a longer watch. Ended series sit apart.',
    });
    expect(sectionOf(body, 'favourites')).toMatchObject({
      description: {
        phone: 'Our curated list, in order',
        wide: 'Our curated list, in order',
      },
      descriptionIcon: 'rule',
    });
    await expectContract('discover', 'signed-out', body);
  });

  it('names the region the app asks for', async () => {
    const body = await hub('nl');
    expect(body.region).toBe('Streaming in the Netherlands');
  });

  it('lays Duration on its ruler: the lengths by width, the ended series apart', async () => {
    const body = await hub();
    const cells = sectionOf(body, 'duration').duration ?? [];
    expect(cells.map(({ range }) => range)).toEqual([
      'Under 6 h',
      '6–10 h',
      'One season',
      '5+ seasons',
      'Ended, any length',
    ]);
    expect(cells.map(({ width }) => width)).toEqual([140, 160, 184, 224, 156]);
    expect(cells.map(({ apart }) => apart)).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(cells.at(-1)?.grow).toBeNull();
    expect(cells[3]?.tile.target).toEqual({
      kind: 'duration',
      slug: 'long-haul',
    });
    // One weekend keeps its clock
    expect(cells[1]?.tile.lineIcon).toBe('clock');
  });

  it('answers Decade oldest first with its eras, Before 1990 opening the index', async () => {
    const body = await hub();
    const decade = sectionOf(body, 'decade').decade;
    expect(decade).not.toBeNull();
    const { axis = [], cells = [], now = '' } = decade ?? {};
    expect(axis).toEqual(['Before 2000', '2000 to 2019', '2020 to now']);
    expect(now).toBe('now');
    expect(cells.map(({ era }) => era)).toEqual([
      '1989 and older',
      '1990',
      '2000',
      '2010',
      '2020',
    ]);
    expect(cells.map(({ big }) => big)).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(cells.at(-1)?.width).toBe(220);
    expect(cells[0]?.tile).toMatchObject({
      name: 'Before 1990',
      target: { kind: 'decade', slug: null },
    });
    expect(cells.at(-1)?.tile).toMatchObject({
      focus: { x: 0.5, y: 0.25 },
      image: expect.stringMatching(/^https:\/\/image\.tmdb\.org\/.+\.jpg$/),
      line: 'This decade',
      lineIcon: 'season',
      look: 'backdrop',
      name: '2020s',
      target: { kind: 'decade', slug: '2020s' },
      wordmark: null,
    });
  });

  it('pairs Country and Language, each with its index apart from its doors', async () => {
    const body = await hub();
    const halves = sectionOf(body, 'where').where ?? [];
    expect(halves.map(({ icon, title }) => [title, icon])).toEqual([
      ['Country', 'globe'],
      ['Language', 'language'],
    ]);
    expect(halves[0]?.all).toEqual({
      label: 'All countries',
      target: { kind: 'country', slug: null },
    });
    expect(halves[1]?.all).toEqual({
      label: 'All languages',
      target: { kind: 'language', slug: null },
    });
    expect(halves[0]?.tiles).toHaveLength(4);
    expect(
      halves.flatMap(({ tiles }) => tiles).every(({ target }) => target.slug),
    ).toBe(true);
  });

  it('opens Network on today’s Essentials, then the networks and All networks', async () => {
    const body = await hub();
    const network = sectionOf(body, 'network').network;
    expect(network).not.toBeNull();
    const {
      all,
      essentials,
      essentialsFailed,
      more,
      tiles = [],
    } = network ?? {};
    expect(all).toEqual({
      label: 'All',
      target: { kind: 'network', slug: null },
    });
    expect(essentialsFailed).toBe(false);
    expect(essentials).toMatchObject({
      all: 'All 244 Apple TV series',
      kicker: 'Today’s network, a different one each day',
      name: 'Apple TV',
      pill: 'All 244 series',
      target: { kind: 'network', slug: 'apple-tv' },
      title: 'Essentials',
    });
    expect(essentials?.shows.length).toBeGreaterThanOrEqual(3);
    expect(tiles[0]).toMatchObject({
      name: 'Apple TV',
      target: { kind: 'network', slug: 'apple-tv' },
      wordmark: {
        ratio: expect.any(Number),
        silhouette: true,
        src: expect.stringMatching(/^https:\/\//),
      },
    });
    expect(more).toMatchObject({
      name: 'All networks',
      target: { kind: 'network', slug: null },
    });
  });

  it('words the favourites, Go deeper, Theme and Genre as the web does', async () => {
    const body = await hub();
    expect(sectionOf(body, 'favourites').shows?.length).toBeGreaterThanOrEqual(
      3,
    );
    const goDeeper = sectionOf(body, 'go-deeper');
    expect(goDeeper.description).toEqual({
      phone: 'Keep exploring: rabbit holes from this week’s trending series.',
      wide: 'Keep exploring: rabbit holes from this week’s trending series.',
    });
    const cards = goDeeper.cards ?? [];
    expect(cards[0]).toMatchObject({
      from: 'Pluribus',
      kicker: 'No. 1 this week',
      kindLabel: 'Theme',
      open: 'Dystopia · 146 series',
      target: { kind: 'theme', slug: 'dystopia' },
      to: 'Dystopia',
    });
    expect(cards[0]?.shows).toHaveLength(3);
    // a creator's card opens a person page: the app has none
    expect(
      cards.find(({ kindLabel }) => kindLabel === 'Creator')?.target,
    ).toBeNull();
    expect(sectionOf(body, 'theme').tiles).toHaveLength(5);
    const genre = sectionOf(body, 'genre');
    expect(genre.description).toEqual({
      phone: 'The wider the tile, the more series.',
      wide: '',
    });
    expect(genre.genre).not.toBeNull();
    const {
      note = '',
      rows = { phone: [], wide: [] },
      tiles = [],
    } = genre.genre ?? {};
    expect(note).toBe(
      'Width follows the number of series (√), one scale for all fifteen',
    );
    expect(tiles[0]).toMatchObject({
      look: 'calm',
      name: 'Drama',
      target: { kind: 'genre', slug: 'drama' },
    });
    // the web's packings: seven rows on a phone, three from 768, every genre once
    expect(rows.phone).toHaveLength(7);
    expect(rows.wide).toHaveLength(3);
    for (const packing of [rows.phone, rows.wide]) {
      expect(
        packing
          .flat()
          .map(({ slug }) => slug)
          .sort(),
      ).toEqual(tiles.map(({ target }) => target.slug).sort());
    }
  });

  it('answers a failed Duration and Go deeper in their place, kept only the outage life', async () => {
    failing(/^\/(duration|discover\/go-deeper)$/);
    const res = await discover(null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(OUTAGE);
    const body: AppDiscover = await res.json();
    expect(
      body.sections.map(({ failed, kind }: Section) => [kind, failed]),
    ).toEqual([
      ['duration', true],
      ['favourites', false],
      ['go-deeper', true],
      ['decade', false],
      ['where', false],
      ['network', false],
      ['theme', false],
      ['genre', false],
    ]);
    expect(sectionOf(body, 'duration').duration).toEqual([]);
    // today's Essentials fails on its own: the network tiles stay
    expect(sectionOf(body, 'network').network).toMatchObject({
      essentials: null,
      essentialsFailed: true,
    });
    expect(body.updated).toBe('');
    await expectContract('discover', 'failed', body);
  });

  it('keeps the tiles but only for the outage life when their counts can’t be read', async () => {
    failing(/\/counts$/);
    const res = await discover(null);
    expect(res.headers.get('cache-control')).toBe(OUTAGE);
    const body: AppDiscover = await res.json();
    const theme = sectionOf(body, 'theme');
    expect(theme.failed).toBe(false);
    expect(theme.tiles?.[0]?.line).toBe('');
  });
});
