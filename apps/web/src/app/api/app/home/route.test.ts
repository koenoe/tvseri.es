import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FIXTURE_TODAY } from '../../../../../e2e/fixtures/home/base.ts';
import { COUNTDOWN_PREMIERES } from '../../../../../e2e/fixtures/home/premieres.ts';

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

beforeEach(async () => {
  await useStubApi();
  // Home's stub builds its day for its own today (`FIXTURE_TODAY`)
  vi.setSystemTime(Date.parse(`${FIXTURE_TODAY}T12:00:00Z`));
  authClient.verify.mockImplementation(verifyStubToken);
});

type Tile = Readonly<{ logo: string; logoRatio: number | null }>;

type Section = Readonly<
  Record<'countdown' | 'stills' | 'whatsOn', unknown> & {
    failed: boolean;
    items: Tile[];
    kind: string;
    title: string;
  }
>;

/** What the stub answers on `path`, changed */
function changeAnswer(path: string, change: (body: unknown) => unknown) {
  const stub = vi.mocked(fetch).getMockImplementation();
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const res = await (stub?.(input, init) ??
      Promise.reject(new Error('no stub')));
    return new URL(String(input)).pathname === path
      ? Response.json(change(await res.json()))
      : res;
  });
}

/** Signed-out Home, and its section of one kind */
async function sectionOf(kind: string) {
  const body = (await (await home(null)).json()) as {
    sections: ReadonlyArray<Section>;
  };
  return { body, section: body.sections.find((each) => each.kind === kind) };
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
      ['new-this-week', 'New this week'],
      ['binge-wall', 'What to binge'],
      ['premieres', 'Premieres'],
      ['stills', 'One season in stills'],
      ['whats-on', 'What’s on'],
    ]);
    const [spotlight, , pick, newThisWeek, , premieres] = body.sections;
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

  it('words One season in stills as the web’s card does', async () => {
    const { section } = await sectionOf('stills');
    expect(section).toMatchObject({
      countdown: null,
      failed: false,
      items: [],
      stills: {
        open: 'Open The Bear',
        season: { number: 2 },
        stills: expect.arrayContaining([
          expect.objectContaining({ code: 'E01', episodeNumber: 1 }),
        ]),
        title: 'The Bear, season 2 in stills',
      },
      whatsOn: null,
    });
  });

  it('answers the Countdown in the stills’ place before a big premiere, in the words its card draws', async () => {
    changeAnswer('/premieres', (body) => ({
      ...(body as object),
      countdown: { isDue: true, items: COUNTDOWN_PREMIERES },
    }));
    const { body, section } = await sectionOf('countdown');
    // the first two are drawn above it (no series twice on Home)
    expect(section).toMatchObject({
      countdown: {
        items: [
          {
            airDate: '2026-12-02',
            facts: ['Dec 2', 'Season 5'],
            title: 'The Traitors: The Celebrity Edition Returns',
          },
        ],
        links: [{ open: 'Open The Traitors: The Celebrity Edition Returns' }],
      },
      failed: false,
      items: [],
      stills: null,
      title: 'Next big premiere',
    });
    expect(body.sections.map(({ kind }) => kind)).not.toContain('stills');
    await expectContract('home', 'countdown', body);
  });

  it('words What’s on and its controls as the web’s card does', async () => {
    const { section } = await sectionOf('whats-on');
    expect(section).toMatchObject({
      failed: false,
      items: [],
      stills: null,
      whatsOn: {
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
      },
    });
  });

  it('leaves out a section the web draws as nothing', async () => {
    changeAnswer('/home/whats-on', (body) => ({
      ...(body as object),
      channels: [],
    }));
    expect((await sectionOf('whats-on')).section).toBeUndefined();
  });

  // The e2e suite measures every block on `/`, which asks the stub for the
  // real clock's day: Pick one's deal turns with it, and what it claims
  // must never leave a block below it with nothing to draw
  it('has every section on the stub API, whatever the day', async () => {
    const kinds = new Set<string>();
    for (let day = 0; day < 48; day += 1) {
      vi.setSystemTime(Date.parse(`${FIXTURE_TODAY}T12:00:00Z`) + day * 864e5);
      const body = await (await home(null)).json();
      kinds.add(body.sections.map(({ kind }: Section) => kind).join(' '));
      expect(body.sections.at(-1).whatsOn.channels).toHaveLength(6);
    }
    expect([...kinds]).toEqual([
      'spotlight top-picks pick-one new-this-week binge-wall premieres stills whats-on',
    ]);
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
      new URL(String(input)).pathname === '/home/whats-on'
        ? Promise.resolve(Response.json({}, { status: 500 }))
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await home(null);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(
      body.sections.find(
        (section: { kind: string }) => section.kind === 'whats-on',
      ),
    ).toEqual({
      bingeWalls: null,
      countdown: null,
      failed: true,
      items: [],
      kind: 'whats-on',
      stills: null,
      subtitle: '',
      title: 'What’s on',
      whatsOn: null,
    });
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=30, stale-while-revalidate=86400',
    );
  });

  it('keeps an answer built from another day’s list (the API’s stand-in) only 30 s', async () => {
    changeAnswer('/premieres', (body) => ({
      ...(body as object),
      date: '2026-11-10',
    }));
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
