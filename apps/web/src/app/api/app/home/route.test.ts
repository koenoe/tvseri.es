import { gzipSync } from 'node:zlib';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FIXTURE_TODAY } from '../../../../../e2e/fixtures/home/base.ts';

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

const home = (viewer?: string | null) =>
  GET(appRequest('/home', { viewer }), undefined);

/** The stub API as `fetch`, before a test changes it */
let stubFetch: typeof fetch | undefined;

beforeEach(async () => {
  await useStubApi();
  stubFetch = vi.mocked(fetch).getMockImplementation();
  // Home's stub builds its day's moments for its own today (`FIXTURE_TODAY`)
  vi.setSystemTime(Date.parse(`${FIXTURE_TODAY}T12:00:00Z`));
  authClient.verify.mockImplementation(verifyStubToken);
});

type Tile = Readonly<{ logo: string; logoRatio: number | null }>;

const FEATURE_KINDS = [
  'archive',
  'binge',
  'countdown',
  'did-you-know',
  'stills',
] as const;
const TOY_KINDS = ['connected-by', 'versus', 'whats-on', 'where-set'] as const;

/** Each kind's own part of its section's feature or toy */
const PART: Readonly<Record<string, string>> = {
  archive: 'archive',
  binge: 'binge',
  'connected-by': 'connectedBy',
  countdown: 'countdown',
  'did-you-know': 'didYouKnow',
  stills: 'stills',
  versus: 'versus',
  'whats-on': 'whatsOn',
  'where-set': 'whereSet',
};

type Json = Record<string, unknown>;

/** The reads `plannedKinds` may change */
const CHANGED = new Set([
  '/collection/top-rated',
  '/home/feature',
  '/home/toy',
]);

/**
 * The day's feature and toy as the API's `?kind=` plans them (the stub
 * answers the kind it is asked for), optionally changing what it answers
 */
function plannedKinds(
  kinds: Readonly<{ feature?: string; toy?: string }>,
  change: (path: string, body: unknown) => unknown = (_, body) => body,
) {
  // over the stub itself, so a second call replaces the first
  const stub = stubFetch;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const kind =
      url.pathname === '/home/feature'
        ? kinds.feature
        : url.pathname === '/home/toy'
          ? kinds.toy
          : undefined;
    if (kind) {
      url.searchParams.set('kind', kind);
    }
    const res = await (stub?.(url.href, init) ??
      Promise.reject(new Error('no stub')));
    if (!res.ok || !CHANGED.has(url.pathname)) {
      return res;
    }
    return Response.json(change(url.pathname, await res.json()));
  });
}

/** Breaking Bad, which every stub chain runs through */
const BREAKING_BAD = 1396;

/**
 * Pick one without Breaking Bad: dealt, it claims every stub chain's
 * middle, and Connected by then draws nothing (no series twice on Home).
 * Did you know, the day's feature, draws it too: these ask for the archive
 */
const withoutPicked = (path: string, body: unknown) =>
  path === '/collection/top-rated' && Array.isArray(body)
    ? body.filter((series: { id: number }) => series.id !== BREAKING_BAD)
    : body;

type MomentSection = Readonly<{
  feature: Json & { archive: Json & { show: Json & { facts: unknown[] } } } & {
    stills: Json;
  };
  toy: {
    connectedBy: { paths: { nodes: { kind: string }[]; title: string }[] };
  };
}>;

/** The answer's feature and toy sections */
async function sectionsOf(res: Response) {
  const body = (await res.json()) as {
    sections: ReadonlyArray<MomentSection & { kind: string }>;
  };
  return {
    feature: body.sections.find((section) => section.kind === 'feature'),
    toy: body.sections.find((section) => section.kind === 'toy'),
  };
}

/** Home's stub member (`e2e/fixtures/home/viewer.ts`) */
const MEMBER = 'stub-user-nina';

describe('GET /api/app/home', () => {
  it('answers the signed-out page’s sections in its order, each with its words', async () => {
    const res = await home(null);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.day).toBe('2026-11-11');
    expect(
      body.sections.map(({ kind, title }: { kind: string; title: string }) => [
        kind,
        title,
      ]),
    ).toEqual([
      ['spotlight', 'Trending this week'],
      ['top-picks', 'Top Picks for November'],
      ['pick-one', 'Can’t decide? Let us pick'],
      ['binge-wall', 'What to binge'],
      ['hidden-gems', 'Hidden gems'],
      ['feature', 'Today’s feature'],
      ['new-this-week', 'New this week'],
      ['premieres', 'Premieres'],
      // the day's toy, Connected by, draws nothing: Pick one deals the
      // series every chain runs through (no series twice on Home)
    ]);
    const [spotlight, , pick, , , , newThisWeek, premieres] = body.sections;
    expect(spotlight.items[0]).toEqual({
      airDate: '',
      backdrop:
        'https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/ds_pluribus_bd.jpg',
      color: '#212628',
      facts: ['2025', '1 season', 'Sci-Fi & Fantasy'],
      hasAired: true,
      id: 225171,
      label: '#1 trending this week',
      line: 'Vince Gilligan’s first show since Better Call Saul',
      logo: 'https://image.tmdb.org/t/p/w500/ds_pluribus_logo.png',
      logoRatio: 2.5,
      // each fact with its icon by name, as the web's line draws it
      meta: [
        { icon: 'calendar', kind: 'date', text: '2025' },
        { icon: 'season', kind: 'seasons', text: '1 season' },
        { icon: 'tag', kind: 'genres', text: 'Sci-Fi & Fantasy' },
      ],
      poster:
        'https://image.tmdb.org/t/p/w300_and_h450_bestv2/ds_pluribus_p.jpg',
      title: 'Pluribus',
    });
    // a logo without a known shape holds no ratio, as on the page
    expect(
      body.sections
        .flatMap(({ items }: { items: Tile[] }) => items)
        .every(
          ({ logo, logoRatio }: Tile) =>
            logoRatio === null || (logo !== '' && logoRatio > 0),
        ),
    ).toBe(true);
    expect(pick.items).toHaveLength(7);
    expect(newThisWeek.items[1]).toMatchObject({
      facts: ['Crime'],
      label: 'Season 3 premiere · Nov 6',
      meta: [{ icon: 'tag', kind: 'genres', text: 'Crime' }],
      title: 'Sneaky Pete',
    });
    // the countdown ("Tonight") is the app's, from the air day
    expect(premieres.items[0]).toMatchObject({
      airDate: '2026-11-11',
      facts: ['Wed Nov 11', 'Full season'],
      label: 'Season 7 premiere',
      // the release ("Full season") is drawn with the seasons icon, as on the ticket
      meta: [
        { kind: 'date', text: 'Wed Nov 11' },
        { kind: 'seasons', text: 'Full season' },
      ],
      title: 'Mocro Maffia',
    });
    await expectContract('home', 'signed-out', body);
  });

  it('answers What to binge’s walls with every word that doesn’t depend on now', async () => {
    const body = await (await home(null)).json();
    const section = body.sections.find(
      ({ kind }: { kind: string }) => kind === 'binge-wall',
    );
    const walls: ReadonlyArray<{
      key: string;
      picks: ReadonlyArray<{ show: { id: number } }>;
    }> = section.bingeWalls;
    expect(section).toMatchObject({ failed: false, items: [], subtitle: '' });
    expect(walls.map(({ key, picks }) => [key, picks.length])).toEqual([
      ['tonight', 3],
      ['weekend', 4],
      ['month', 4],
      ['season', 4],
    ]);
    // the tile's line: how long, which part, what it is
    expect(walls[2]?.picks[0]).toEqual({
      episodes: 28,
      label: 'The Leftovers, 3 seasons, 27 hours',
      minutes: 1596,
      open: 'Open The Leftovers',
      own: null,
      show: expect.objectContaining({
        color: '#2d3a40',
        facts: ['27h', '3 seasons', 'Drama'],
        logoRatio: 3.8,
        meta: [
          { icon: 'clock', kind: 'length', text: '27h' },
          { icon: 'season', kind: 'seasons', text: '3 seasons' },
          { icon: 'tag', kind: 'genres', text: 'Drama' },
        ],
        title: 'The Leftovers',
      }),
    });
    // no series twice on Home
    const elsewhere = new Set(
      body.sections.flatMap(({ items }: { items: { id: number }[] }) =>
        items.map(({ id }) => id),
      ),
    );
    expect(
      walls
        .flatMap(({ picks }) => picks.map(({ show }) => show.id))
        .filter((id) => elsewhere.has(id)),
    ).toEqual([]);
  });

  it.each(FEATURE_KINDS)(
    'answers the day’s feature, %s, in the words its card draws',
    async (kind) => {
      plannedKinds({ feature: kind });
      const body = await (await home(null)).json();
      const section = body.sections.find(
        (each: { kind: string }) => each.kind === 'feature',
      );
      expect(section).toMatchObject({ failed: false, items: [], toy: null });
      expect(section.feature.kind).toBe(kind);
      // only its own kind's part
      expect(
        Object.entries(section.feature)
          .filter(([, value]) => value !== null && typeof value === 'object')
          .map(([key]) => key),
      ).toEqual([PART[kind]]);
      await expectContract('home', `feature-${kind}`, body);
    },
  );

  it.each(TOY_KINDS)(
    'answers the day’s toy, %s, in the words its card draws',
    async (kind) => {
      plannedKinds({ feature: 'archive', toy: kind }, withoutPicked);
      const body = await (await home(null)).json();
      const section = body.sections.find(
        (each: { kind: string }) => each.kind === 'toy',
      );
      expect(section).toMatchObject({
        failed: false,
        feature: null,
        items: [],
      });
      expect(section.toy.kind).toBe(kind);
      expect(
        Object.entries(section.toy)
          .filter(([, value]) => value !== null && typeof value === 'object')
          .map(([key]) => key),
      ).toEqual([PART[kind]]);
      await expectContract('home', `toy-${kind}`, body);
    },
  );

  it('words the archive and a connected chain as the web’s cards do', async () => {
    plannedKinds({ feature: 'archive', toy: 'connected-by' }, withoutPicked);
    const archive = await sectionsOf(await home(null));
    expect(archive.feature?.feature.archive).toMatchObject({
      line: expect.stringMatching(/this week\.$/),
      why: expect.stringMatching(/^\d+ years old, not trending this week$/),
    });
    expect(archive.feature?.feature.archive.show.facts).toHaveLength(3);
    const [path] = archive.toy?.toy.connectedBy.paths ?? [];
    expect(path?.title).toMatch(/ to .+, in 2 steps$/);
    expect(path?.nodes.map((node) => node.kind)).toEqual([
      'show',
      'person',
      'show',
      'person',
      'show',
    ]);
  });

  it('words the stills as the web’s card does', async () => {
    plannedKinds({ feature: 'stills' });
    const stills = await sectionsOf(await home(null));
    expect(stills.feature?.feature.stills).toMatchObject({
      stills: expect.arrayContaining([
        expect.objectContaining({ code: 'E01', episodeNumber: 1 }),
      ]),
      title: expect.stringMatching(/, season \d+ in stills$/),
    });
  });

  it('plans the Binge calculator’s every pace from the answer’s day, and stays small', async () => {
    plannedKinds({ feature: 'binge' });
    const text = await (await home(null)).text();
    const { sections } = JSON.parse(text) as {
      sections: ReadonlyArray<{ feature: Json | null; kind: string }>;
    };
    const binge = sections.find((section) => section.kind === 'feature')
      ?.feature?.binge as {
      choices: ReadonlyArray<{
        open: string;
        plans: ReadonlyArray<{
          line: string[];
          nights: string;
          perNight: number;
        }>;
      }>;
      words: Json;
    };
    expect(binge.words).toMatchObject({
      defaults: { nights: 'every', perNight: 2 },
      tonight: 'Tonight',
    });
    for (const choice of binge.choices) {
      expect(choice.open).toMatch(/^Open /);
      expect(
        new Set(choice.plans.map((plan) => `${plan.perNight} ${plan.nights}`))
          .size,
      ).toBe(12);
    }
    const [first] = binge.choices;
    expect(first?.plans[0]).toMatchObject({
      line: [
        expect.stringMatching(/ a night$/),
        'every night',
        expect.any(String),
      ],
      nights: 'every',
      perNight: 1,
    });
    // every plan rides along: still a few KB over the wire
    expect(gzipSync(text).length).toBeLessThan(16_000);
  });

  it('carries each toy’s control words, as the web’s cards word them', async () => {
    const toyOf = async (kind: string) => {
      plannedKinds({ feature: 'archive', toy: kind }, withoutPicked);
      const { toy } = await sectionsOf(await home(null));
      return toy?.toy as unknown as Record<
        string,
        Json & { [key: string]: unknown }
      >;
    };
    const versus = (await toyOf('versus')).versus;
    expect(versus).toMatchObject({
      another: 'Another pair',
      pairs: expect.arrayContaining([
        expect.objectContaining({
          left: expect.objectContaining({
            open: expect.stringMatching(/^Open /),
          }),
        }),
      ]),
    });
    const whatsOn = (await toyOf('whats-on')).whatsOn;
    expect(whatsOn).toMatchObject({
      channels: expect.arrayContaining([
        expect.objectContaining({ number: '01', screen: 'CH 01' }),
        // "All on HBO" opens the network's landing (`ChannelCaption`)
        expect.objectContaining({
          all: {
            target: { kind: 'network', slug: expect.any(String) },
            text: expect.stringMatching(/^All on /),
          },
        }),
      ]),
      down: 'Channel down',
      list: 'Channels',
      up: 'Channel up',
    });
    const whereSet = (await toyOf('where-set')).whereSet as {
      map: string;
      places: ReadonlyArray<{
        links: ReadonlyArray<{ label: string }>;
        name: string;
        next: string;
        shows: ReadonlyArray<{ title: string }>;
      }>;
    };
    expect(whereSet.map).toBe('Map of where series are set');
    const [place] = whereSet.places;
    expect(place?.next).toBe(`Next series set in ${place?.name}`);
    expect(place?.links).toEqual(
      place?.shows.map((show) => ({
        label: `${show.title}, set in ${place.name}`,
      })),
    );
    expect((await toyOf('connected-by')).connectedBy).toMatchObject({
      another: 'Another path',
    });
  });

  it('words each feature card’s button to its series', async () => {
    const featureOf = async (kind: string) => {
      plannedKinds({ feature: kind });
      const { feature } = await sectionsOf(await home(null));
      return feature?.feature as unknown as Record<string, Json>;
    };
    const opens = (title: unknown) => `Open ${String(title)}`;
    const stills = (await featureOf('stills')).stills as {
      open: string;
      show: { title: string };
    };
    expect(stills.open).toBe(opens(stills.show.title));
    const facts = (
      (await featureOf('did-you-know')).didYouKnow as {
        facts: ReadonlyArray<{ open: string; show: { title: string } }>;
      }
    ).facts;
    expect(facts.map((fact) => fact.open)).toEqual(
      facts.map((fact) => opens(fact.show.title)),
    );
    const countdown = (await featureOf('countdown')).countdown as {
      items: ReadonlyArray<{ title: string }>;
      links: ReadonlyArray<{ open: string }>;
    };
    expect(countdown.links).toEqual(
      countdown.items.map((item) => ({ open: opens(item.title) })),
    );
  });

  it('leaves out a feature the web draws as nothing', async () => {
    plannedKinds({ feature: 'did-you-know' }, (path, body) =>
      path === '/home/feature'
        ? { ...(body as Json), feature: { facts: [], kind: 'did-you-know' } }
        : body,
    );
    const body = await (await home(null)).json();
    expect(
      body.sections.map((section: { kind: string }) => section.kind),
    ).not.toContain('feature');
  });

  it('is kept by the CDN until midnight, when the day turns over', async () => {
    const res = await home(null);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=10800, stale-while-revalidate=33300',
    );
  });

  it('keeps a section whose read failed as its failed state, kept by the CDN only 30 s', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      new URL(String(input)).pathname === '/home/hidden-gems'
        ? Promise.resolve(Response.json({}, { status: 500 }))
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await home(null);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(
      body.sections.find(
        (section: { kind: string }) => section.kind === 'hidden-gems',
      ),
    ).toEqual({
      bingeWalls: null,
      failed: true,
      feature: null,
      items: [],
      kind: 'hidden-gems',
      subtitle: 'Loved by the few who found them',
      title: 'Hidden gems',
      toy: null,
    });
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=30, stale-while-revalidate=86400',
    );
  });

  it('keeps an answer built from another day’s list (the API’s stand-in) only 30 s', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const res = await (stub?.(input, init) ??
        Promise.reject(new Error('no stub')));
      if (new URL(String(input)).pathname !== '/premieres') {
        return res;
      }
      return Response.json({ ...(await res.json()), date: '2026-11-10' });
    });
    const res = await home(null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=30, stale-while-revalidate=86400',
    );
  });

  it('answers a signed-in member the same sections for now: a public read never sees a viewer', async () => {
    const [signedOut, signedIn] = await Promise.all([home(null), home(MEMBER)]);
    expect(signedIn.status).toBe(200);
    expect(signedIn.headers.get('cache-control')).toBe(
      signedOut.headers.get('cache-control'),
    );
    expect(await signedIn.json()).toEqual(await signedOut.json());
  });

  it('is a failed read when every section failed, so the app keeps its last Home', async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({}, { status: 500 }));
    const res = await home(null);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});
