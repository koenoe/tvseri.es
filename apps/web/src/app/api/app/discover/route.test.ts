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

const discover = (viewer?: string | null) =>
  GET(appRequest('/discover', { viewer }), undefined);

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

type Named = Readonly<{ id: string; title: string }>;

const OUTAGE = 'public, s-maxage=30, stale-while-revalidate=86400';
const SHORT = 'public, s-maxage=86400, stale-while-revalidate=21600';

describe('GET /api/app/discover', () => {
  it('answers the hub’s lenses and sections in the web’s order, with its words', async () => {
    const res = await discover(null);
    expect(res.status).toBe(200);
    // Go deeper and the favourites are the web's `short` reads
    expect(res.headers.get('cache-control')).toBe(SHORT);
    const body = await res.json();
    expect(body.title).toBe('Discover');
    expect(body.subtitle).toBe(
      'Six ways into every series, and our all-time favourites. Every tile opens its own page.',
    );
    expect(body.lenses.map(({ id, title }: Named) => [id, title])).toEqual([
      ['duration', 'Duration'],
      ['decade', 'Decade'],
      ['country', 'Country'],
      ['language', 'Language'],
      ['network', 'Network'],
      ['theme', 'Theme'],
    ]);
    // the phone's line where the web words it twice; the pair's for both halves
    expect(body.lenses[0].description).toBe(
      'Shortest first; a wider tile is a longer watch.',
    );
    expect(body.lenses[2].description).toBe(
      'Where a series was made, and the language it was made in.',
    );
    expect(body.lenses[3].description).toBe(body.lenses[2].description);
    expect(
      body.sections.map(({ kind, title }: Named & { kind: string }) => [
        kind,
        title,
      ]),
    ).toEqual([
      ['essentials', 'Essentials'],
      ['favourites', 'All-time favourites'],
      ['go-deeper', 'Go deeper'],
      ['genre', 'Genre'],
    ]);
    expect(
      body.lenses.every(({ failed }: { failed: boolean }) => !failed),
    ).toBe(true);
    await expectContract('discover', 'signed-out', body);
  });

  it('answers each tile as its landing, its art and its line', async () => {
    const { lenses } = await (await discover(null)).json();
    const decade = lenses.find(({ id }: Named) => id === 'decade');
    expect(decade.tiles[0]).toMatchObject({
      focus: { x: 0.5, y: 0.25 },
      image: expect.stringMatching(/^https:\/\/image\.tmdb\.org\/.+\.jpg$/),
      line: 'This decade',
      lineIcon: 'season',
      look: 'backdrop',
      name: '2020s',
      target: { kind: 'decade', slug: '2020s' },
      wordmark: null,
    });
    // Before 1990 opens every decade: the index
    expect(decade.tiles.at(-1)).toMatchObject({
      name: 'Before 1990',
      target: { kind: 'decade', slug: null },
    });
    const country = lenses.find(({ id }: Named) => id === 'country');
    expect(country.tiles.at(-1).target).toEqual({
      kind: 'country',
      slug: null,
    });
    const duration = lenses.find(({ id }: Named) => id === 'duration');
    expect(
      duration.tiles.map(({ target }: { target: unknown }) => target),
    ).toContainEqual({ kind: 'duration', slug: 'long-haul' });
    // One weekend keeps its clock
    expect(
      duration.tiles.find(
        ({ name }: { name: string }) => name === 'One weekend',
      )?.lineIcon,
    ).toBe('clock');
    const network = lenses.find(({ id }: Named) => id === 'network');
    expect(network.tiles[0]).toMatchObject({
      name: 'Apple TV',
      target: { kind: 'network', slug: 'apple-tv' },
      wordmark: {
        ratio: expect.any(Number),
        silhouette: true,
        src: expect.stringMatching(/^https:\/\//),
      },
    });
  });

  it('words the sections under the lenses as the web’s cards do', async () => {
    const { sections } = await (await discover(null)).json();
    const [essentials, favourites, goDeeper, genre] = sections;
    expect(essentials.essentials).toMatchObject({
      all: 'All 244 series',
      name: 'Apple TV',
      target: { kind: 'network', slug: 'apple-tv' },
    });
    expect(essentials.shows.length).toBeGreaterThanOrEqual(3);
    expect(favourites.subtitle).toBe('Our curated list, in order');
    expect(favourites.shows.length).toBeGreaterThanOrEqual(3);
    expect(goDeeper.subtitle).toBe(
      'Keep exploring: rabbit holes from this week’s trending series.',
    );
    expect(goDeeper.cards[0]).toMatchObject({
      from: 'Pluribus',
      kicker: 'No. 1 this week',
      kindLabel: 'Theme',
      open: 'Dystopia · 146 series',
      target: { kind: 'theme', slug: 'dystopia' },
      to: 'Dystopia',
    });
    expect(goDeeper.cards[0].shows).toHaveLength(3);
    // a creator's card opens a person page: the app has none
    expect(
      goDeeper.cards.find(
        ({ kindLabel }: { kindLabel: string }) => kindLabel === 'Creator',
      )?.target,
    ).toBeNull();
    expect(genre.subtitle).toBe('The wider the tile, the more series.');
    expect(genre.tiles[0]).toMatchObject({
      look: 'calm',
      name: 'Drama',
      target: { kind: 'genre', slug: 'drama' },
    });
  });

  it('answers a failed lens and a failed Go deeper in their place, kept only the outage life', async () => {
    failing(/^\/(duration|discover\/go-deeper)$/);
    const res = await discover(null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(OUTAGE);
    const body = await res.json();
    expect(body.lenses[0]).toMatchObject({
      failed: true,
      id: 'duration',
      tiles: [],
    });
    expect(
      body.sections.map(
        ({ failed, kind }: { failed: boolean; kind: string }) => [kind, failed],
      ),
    ).toEqual([
      ['essentials', true],
      ['favourites', false],
      ['go-deeper', true],
      ['genre', false],
    ]);
    expect(body.sections[0]).toMatchObject({ essentials: null, shows: [] });
    await expectContract('discover', 'failed', body);
  });

  it('keeps the tiles but only for the outage life when their counts can’t be read', async () => {
    failing(/\/counts$/);
    const res = await discover(null);
    expect(res.headers.get('cache-control')).toBe(OUTAGE);
    const body = await res.json();
    const theme = body.lenses.find(({ id }: Named) => id === 'theme');
    expect(theme.failed).toBe(false);
    expect(theme.tiles[0].line).toBe('');
  });
});
