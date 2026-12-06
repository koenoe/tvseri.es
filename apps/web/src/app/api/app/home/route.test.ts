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

beforeEach(async () => {
  await useStubApi();
  // Home's stub builds its day's moments for its own today (`FIXTURE_TODAY`)
  vi.setSystemTime(Date.parse(`${FIXTURE_TODAY}T12:00:00Z`));
  authClient.verify.mockImplementation(verifyStubToken);
});

type Tile = Readonly<{ logo: string; logoRatio: number | null }>;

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
      ['hidden-gems', 'Hidden gems'],
      ['new-this-week', 'New this week'],
      ['premieres', 'Premieres'],
    ]);
    const [spotlight, , pick, , newThisWeek, premieres] = body.sections;
    expect(spotlight.items[0]).toEqual({
      airDate: '',
      backdrop:
        'https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/ds_pluribus_bd.jpg',
      color: '#212628',
      facts: ['2025', '1 season', 'Sci-Fi & Fantasy'],
      id: 225171,
      label: '#1 trending this week',
      line: 'Vince Gilligan’s first show since Better Call Saul',
      logo: 'https://image.tmdb.org/t/p/w500/ds_pluribus_logo.png',
      logoRatio: 2.5,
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
      title: 'Sneaky Pete',
    });
    // the countdown ("Tonight") is the app's, from the air day
    expect(premieres.items[0]).toMatchObject({
      airDate: '2026-11-11',
      facts: ['Wed Nov 11', 'Full season'],
      label: 'Season 7 premiere',
      title: 'Mocro Maffia',
    });
    await expectContract('home', 'signed-out', body);
  });

  it('is kept by the CDN until midnight, when the day turns over', async () => {
    const res = await home(null);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=43200, stale-while-revalidate=900',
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
      failed: true,
      items: [],
      kind: 'hidden-gems',
      subtitle: 'Loved by the few who found them',
      title: 'Hidden gems',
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
