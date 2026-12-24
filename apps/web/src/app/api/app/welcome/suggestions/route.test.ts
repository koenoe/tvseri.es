import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  accountGone,
  answerApiReads,
  appRequest,
  failApiReads,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const [{ VIEWERS, reset }, { providersFor }] = await Promise.all([
  import('../../../../../../e2e/stub-api/fixtures/show/store.ts'),
  import('../../../../../../e2e/stub-api/fixtures/settings/store.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');
const { GET: STATES } = await import('../states/route');
const { CATALOGUE_PAGES, MAX_CATALOGUE_PROVIDERS } = await import(
  '@/lib/welcome/suggestions'
);

const SHORT = 'public, s-maxage=86400, stale-while-revalidate=21600';
const OUTAGE = 'public, s-maxage=30, stale-while-revalidate=86400';

const suggestions = async (query: string, viewer: string | null = null) =>
  GET(appRequest(`/welcome/suggestions?${query}`, { viewer }), undefined);

const idOf = (region: string, name: string) => {
  const provider = providersFor(region).find((p) => p.name === name);
  if (!provider) {
    throw new Error(`the stub has no ${name} in ${region}`);
  }
  return provider.id;
};

/** The API paths the handler asked for since the test began */
const asked = (path: string) =>
  vi
    .mocked(fetch)
    .mock.calls.map(([input]) => new URL(String(input)))
    .filter((url) => url.pathname === path);

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
  reset('nina');
  reset('alex');
});

describe('GET /api/app/welcome/suggestions', () => {
  it('pages the region’s popular series twelve at a time, with today’s top', async () => {
    const res = await suggestions('list=watching&region=GB');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(SHORT);
    const body = await res.json();
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items.length).toBeLessThanOrEqual(12);
    expect(
      new Set(body.items.map((t: { seriesId: number }) => t.seriesId)).size,
    ).toBe(body.items.length);
    expect(body.top?.label).toBe('Today’s top series');
    await expectContract('welcome-suggestions', 'watching', body);
  });

  it('leads with the asked services’ catalogues, each tile naming its service', async () => {
    const netflix = idOf('GB', 'Netflix');
    const body = await (
      await suggestions(`list=watching&region=GB&services=${netflix}`)
    ).json();
    expect(body.items[0]?.subline).toBe('Netflix');
    expect(body.top?.label).toBe('Today’s top series');
  });

  it('answers the watched step’s tabs, no top', async () => {
    const body = await (await suggestions('list=top-rated&region=GB')).json();
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.top).toBeNull();
    await expectContract('welcome-suggestions', 'top-rated', body);
  });

  it('searches by its words alone, no season reads', async () => {
    // The app asks with `q` only (one CDN copy in every region).
    const res = await suggestions('q=the%20bear');
    const body = await res.json();
    expect(body.nextPage).toBeNull();
    expect(body.items.length).toBeGreaterThan(0);
    expect(
      vi
        .mocked(fetch)
        .mock.calls.some(([input]) =>
          new URL(String(input)).pathname.startsWith('/series/'),
        ),
    ).toBe(false);
    await expectContract('welcome-suggestions', 'search', body);
  });

  it('answers the on-your-services tab for the asked services', async () => {
    const netflix = idOf('GB', 'Netflix');
    const body = await (
      await suggestions(`list=on-your-services&region=GB&services=${netflix}`)
    ).json();
    expect(body.top).toBeNull();
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items[0]?.subline).toBe('Netflix');
  });

  it('gives any spelling of one set of services the same answer', async () => {
    const netflix = idOf('GB', 'Netflix');
    const disney = idOf('GB', 'Disney+');
    const a = await (
      await suggestions(`list=watching&region=GB&services=${netflix},${disney}`)
    ).text();
    const b = await (
      await suggestions(
        `list=watching&region=gb&services=${disney},${netflix},${disney}`,
      )
    ).text();
    expect(b).toBe(a);
  });

  it('reads a capped number of catalogue pages, however many services are asked', async () => {
    const all = providersFor('DE').map((p) => p.id);
    expect(all.length).toBeGreaterThan(MAX_CATALOGUE_PROVIDERS);
    await suggestions(`list=watching&region=DE&services=${all.join(',')}`);
    const reads = asked('/discover');
    expect(reads.length).toBeLessThanOrEqual(
      MAX_CATALOGUE_PROVIDERS * CATALOGUE_PAGES,
    );
    // the region's own order: its first services, never the lowest ids
    const read = new Set(
      reads.map((url) => Number(url.searchParams.get('with_watch_providers'))),
    );
    expect([...read]).toEqual(all.slice(0, MAX_CATALOGUE_PROVIDERS));
  });

  it('pages one fixed order: no series twice, none skipped, the same reads each page', async () => {
    const services = providersFor('GB')
      .slice(0, 3)
      .map((p) => p.id)
      .join(',');
    const seen: number[] = [];
    let page: number | null = 1;
    while (page) {
      const before = vi.mocked(fetch).mock.calls.length;
      const body: { items: { seriesId: number }[]; nextPage: number | null } =
        await (
          await suggestions(
            `list=watching&page=${page}&region=GB&services=${services}`,
          )
        ).json();
      const discover = vi
        .mocked(fetch)
        .mock.calls.slice(before)
        .filter(([input]) => new URL(String(input)).pathname === '/discover');
      expect(discover).toHaveLength(3 * CATALOGUE_PAGES);
      seen.push(...body.items.map((tile) => tile.seriesId));
      page = body.nextPage;
    }
    expect(new Set(seen).size).toBe(seen.length);
    const whole: { items: { seriesId: number }[] } = await (
      await suggestions(`list=watching&page=1&region=GB&services=${services}`)
    ).json();
    expect(seen.slice(0, whole.items.length)).toEqual(
      whole.items.map((tile) => tile.seriesId),
    );
  });

  it('keeps an answer built over a failed read only for the outage life', async () => {
    failApiReads('/discover');
    const netflix = idOf('GB', 'Netflix');
    const res = await suggestions(
      `list=watching&region=GB&services=${netflix}`,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(OUTAGE);
  });

  it('refuses a list, page, region or services it can’t read', async () => {
    expect((await suggestions('list=everything&region=GB')).status).toBe(400);
    expect((await suggestions('list=watching&page=0&region=GB')).status).toBe(
      400,
    );
    expect((await suggestions('list=watching')).status).toBe(400);
    expect((await suggestions('list=watching&region=GBR')).status).toBe(400);
    expect(
      (await suggestions('list=watching&region=GB&services=8,x')).status,
    ).toBe(400);
    expect((await suggestions('q=&region=GB')).status).toBe(400);
  });
});

describe('the public answer', () => {
  /** A page with a series alex has a state on (The Bear), so a leak would show */
  const URL_WITH_STATE = 'q=the%20bear&region=GB';

  it('never varies by viewer: no token, nina’s, alex’s give the same bytes', async () => {
    const anonymous = await suggestions(URL_WITH_STATE, null);
    const nina = await suggestions(URL_WITH_STATE, VIEWERS.nina.id);
    const alex = await suggestions(URL_WITH_STATE, VIEWERS.alex.id);
    for (const res of [anonymous, nina, alex]) {
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(SHORT);
    }
    const body = await anonymous.text();
    expect(await nina.text()).toBe(body);
    expect(await alex.text()).toBe(body);
    const parsed: { items: { seriesId: number; state: unknown }[] } =
      JSON.parse(body);
    expect(parsed.items.every((tile) => tile.state === null)).toBe(true);
    // alex has a state on one of these: the viewer's layer says so
    const states = await STATES(
      appRequest(
        `/welcome/states?ids=${parsed.items.map((t) => t.seriesId).join(',')}`,
        { viewer: VIEWERS.alex.id },
      ),
      undefined,
    );
    const layer: { states: { state: unknown }[] } = await states.json();
    expect(layer.states.some((s) => s.state !== null)).toBe(true);
  });

  it('still refuses a bad token (401), so the app refreshes it', async () => {
    authClient.verify.mockResolvedValueOnce({ err: new Error('expired') });
    const res = await suggestions(URL_WITH_STATE, VIEWERS.nina.id);
    expect(res.status).toBe(401);
  });
});

describe('GET /api/app/welcome/states', () => {
  it('words each asked series’ state, in the asked order', async () => {
    const res = await STATES(
      appRequest('/welcome/states?ids=136315,1399', {
        viewer: VIEWERS.alex.id,
      }),
      undefined,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body.states.map((s: { seriesId: number }) => s.seriesId)).toEqual([
      136315, 1399,
    ]);
    await expectContract('welcome-states', 'member', body);
  });

  // Every series unpicked would take away the ones the member just answered
  it.each([
    ['the sign-out for a gone account', accountGone, 401, 'AccountGone'],
    [
      'a failed read while the API is away',
      () => Response.json({}, { status: 503 }),
      502,
      'Failed',
    ],
  ])('answers %s, never “nothing picked”', async (_, answer, status, error) => {
    answerApiReads(['/me/series-states'], answer);
    const res = await STATES(
      appRequest('/welcome/states?ids=136315', { viewer: VIEWERS.alex.id }),
      undefined,
    );
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
  });
});
