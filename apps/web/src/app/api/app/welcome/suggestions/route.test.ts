import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const [{ VIEWERS, reset }, { settingsOf, providersFor }] = await Promise.all([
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

const nina = VIEWERS.nina.id;

const suggestions = async (query: string, viewer: string | null = nina) =>
  GET(appRequest(`/welcome/suggestions?${query}`, { viewer }), undefined);

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
  reset('nina');
});

const netflix = () => {
  const provider = providersFor('GB').find((p) => p.name === 'Netflix');
  if (!provider) {
    throw new Error('the stub has no Netflix');
  }
  return provider;
};

describe('GET /api/app/welcome/suggestions', () => {
  it('pages the region’s popular series twelve at a time, with today’s top', async () => {
    const settings = settingsOf(nina);
    if (settings) {
      settings.user = { ...settings.user, watchProviders: [] };
    }
    const res = await suggestions('list=watching');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items.length).toBeLessThanOrEqual(12);
    expect(
      new Set(body.items.map((t: { seriesId: number }) => t.seriesId)).size,
    ).toBe(body.items.length);
    expect(body.top?.label).toBe('Today’s top series');
    await expectContract('welcome-suggestions', 'watching', body);
  });

  it('leads with the picked services’ catalogues, each tile naming its service', async () => {
    const settings = settingsOf(nina);
    if (settings) {
      settings.user = { ...settings.user, watchProviders: [netflix()] };
    }
    const body = await (await suggestions('list=watching')).json();
    expect(body.items[0]?.subline).toBe('Netflix');
    // The stub's synthetic /discover catalogue has no overlap with trending;
    // top stays on today's trending hit rather than a raw discover #1.
    expect(body.top?.label).toBe('Today’s top series');
  });

  it('answers the watched step’s tabs, no top', async () => {
    const body = await (await suggestions('list=top-rated')).json();
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.top).toBeNull();
    await expectContract('welcome-suggestions', 'top-rated', body);
  });

  it('searches, with the member’s state on each result', async () => {
    const body = await (await suggestions('q=the%20bear')).json();
    expect(body.nextPage).toBeNull();
    await expectContract('welcome-suggestions', 'search', body);
  });

  it('skips season enrichment when searching with step=watching', async () => {
    const body = await (await suggestions('q=the%20bear&step=watching')).json();
    expect(body.nextPage).toBeNull();
    expect(body.items.length).toBeGreaterThan(0);
    for (const item of body.items) {
      expect(item.seasons).toBeNull();
    }
  });

  it('answers the watched step’s on-your-services tab when services are picked', async () => {
    const settings = settingsOf(nina);
    if (settings) {
      settings.user = { ...settings.user, watchProviders: [netflix()] };
    }
    const body = await (await suggestions('list=on-your-services')).json();
    expect(body.top).toBeNull();
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items[0]?.subline).toBe('Netflix');
  });

  it('refuses a list or page it doesn’t know', async () => {
    expect((await suggestions('list=everything')).status).toBe(400);
    expect((await suggestions('list=watching&page=0')).status).toBe(400);
    expect((await suggestions('q=')).status).toBe(400);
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
    const body = await res.json();
    expect(body.states.map((s: { seriesId: number }) => s.seriesId)).toEqual([
      136315, 1399,
    ]);
    await expectContract('welcome-states', 'member', body);
  });
});
