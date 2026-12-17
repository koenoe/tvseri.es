import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answerApiReads,
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

// after `appCall`: the fixtures' image URLs are fixed when first evaluated
const [{ settingsOf }, { VIEWERS }] = await Promise.all([
  import('../../../../../../e2e/stub-api/fixtures/settings/store.ts'),
  import('../../../../../../e2e/stub-api/fixtures/show/store.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET, PUT } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('PUT /api/app/me/watch-providers', () => {
  const saves = () =>
    vi
      .mocked(fetch)
      .mock.calls.filter(
        ([url, init]) =>
          new URL(String(url)).pathname === '/me/watch-providers' &&
          init?.method === 'PUT',
      );

  it('saves streaming services and returns formatted icons', async () => {
    const res = await PUT(
      appRequest('/me/watch-providers', {
        body: JSON.stringify({ providerIds: [8, 337] }),
        method: 'PUT',
      }),
      undefined,
    );
    expect(res.status).toBe(200);
    expect(saves()).toHaveLength(1);
    const body = await res.json();
    expect(body.watchesOn.length).toBeGreaterThanOrEqual(1);
    await expectContract('profile-watch-providers', 'updated', body);
  });

  it('answers the services the API kept, by id and in order, so Settings settles on them', async () => {
    const state = settingsOf(VIEWERS.rae.id);
    if (!state) {
      throw new Error('rae has no settings state');
    }
    const before = state.user;
    try {
      const res = await PUT(
        appRequest('/me/watch-providers', {
          body: JSON.stringify({ providerIds: [337, 8] }),
          method: 'PUT',
          viewer: VIEWERS.rae.id,
        }),
        undefined,
      );
      expect(res.status).toBe(200);
      const { services } = await res.json();
      expect(services).toEqual([
        {
          connection: 'disney',
          id: 337,
          logo: 'https://assets.test/img/pp_prov_disney.png',
          name: 'Disney+',
        },
        {
          connection: 'netflix',
          id: 8,
          logo: 'https://assets.test/img/st_prov_netflix.png',
          name: 'Netflix',
        },
      ]);
    } finally {
      state.user = before;
    }
  });

  /** rae with no saved country picks DE's own service, the phone saying `region`, the IP `ip` */
  const pickWithoutCountry = async (
    region: string | null,
    ip: string,
  ): Promise<Response> => {
    const state = settingsOf(VIEWERS.rae.id);
    if (!state) {
      throw new Error('rae has no settings state');
    }
    const before = state.user;
    state.user = { ...before, country: undefined };
    try {
      const req = appRequest(
        `/me/watch-providers${region ? `?region=${region}` : ''}`,
        {
          body: JSON.stringify({ providerIds: [9001] }),
          method: 'PUT',
          viewer: VIEWERS.rae.id,
        },
      );
      req.headers.set('x-vercel-ip-country', ip);
      return await PUT(req, undefined);
    } finally {
      state.user = before;
    }
  };

  it('names a pick from the phone’s region when the member has saved no country, as the read listed it, wherever the IP is', async () => {
    const res = await pickWithoutCountry('DE', 'GB');
    expect(res.status).toBe(200);
    expect(saves()).toHaveLength(1);
  });

  it('never takes the IP’s country for the phone’s: without either, the shared default names the picks', async () => {
    const res = await pickWithoutCountry(null, 'DE');
    expect(res.status).toBe(502);
    expect(saves()).toEqual([]);
  });

  it('names the picks from the region list the read listed them from (its cached read, with colours)', async () => {
    await PUT(
      appRequest('/me/watch-providers', {
        body: JSON.stringify({ providerIds: [8] }),
        method: 'PUT',
      }),
      undefined,
    );
    const reads = vi
      .mocked(fetch)
      .mock.calls.filter(
        ([url]) =>
          new URL(String(url)).pathname === '/discover/watch-providers',
      )
      .map(([url]) => new URL(String(url)).searchParams.get('include_colors'));
    expect(reads).toEqual(['true']);
  });

  it('502s without saving when the region’s services can’t be read', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      new URL(String(input)).pathname === '/discover/watch-providers'
        ? Promise.resolve(Response.json({}, { status: 503 }))
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await PUT(
      appRequest('/me/watch-providers', {
        body: JSON.stringify({ providerIds: [8, 337] }),
        method: 'PUT',
      }),
      undefined,
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
    expect(saves()).toEqual([]);
  });

  it('502s without saving a part of the list when a picked service can’t be named', async () => {
    const res = await PUT(
      appRequest('/me/watch-providers', {
        body: JSON.stringify({ providerIds: [8, 987654] }),
        method: 'PUT',
      }),
      undefined,
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
    expect(saves()).toEqual([]);
  });

  // It answered every refused save 502, so a deleted account stayed signed in
  it('passes AccountGone through as the sign-out', async () => {
    answerApiReads(['/me/watch-providers'], () =>
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await PUT(
      appRequest('/me/watch-providers', {
        body: JSON.stringify({ providerIds: [8] }),
        method: 'PUT',
      }),
      undefined,
    );
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('400s invalid JSON and 401s signed out', async () => {
    expect(
      (
        await PUT(
          appRequest('/me/watch-providers', { body: '{', method: 'PUT' }),
          undefined,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await PUT(
          appRequest('/me/watch-providers', {
            body: JSON.stringify({ providerIds: [8] }),
            method: 'PUT',
            viewer: null,
          }),
          undefined,
        )
      ).status,
    ).toBe(401);
  });
});

const LAST_SYNC = Date.UTC(2026, 10, 11, 21, 14);

/** One of the viewer's links, as the API's one list has it */
const link = (facts: Record<string, unknown>) => ({
  lastSyncedAt: LAST_SYNC,
  profileName: null,
  status: 'ok',
  sync: null,
  unresolvedCount: 0,
  ...facts,
});

/** rae's Streaming services, from a phone set to `country` (its `?region=`) */
const read = (country = 'GB') =>
  GET(
    appRequest(`/me/watch-providers?region=${country}`, {
      viewer: VIEWERS.rae.id,
    }),
    undefined,
  );

describe('GET /api/app/me/watch-providers', () => {
  it('answers the region, the member’s services in their order and the region’s services, as the web’s Settings', async () => {
    const res = await read();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body.region).toEqual({
      chosen: false,
      code: 'GB',
      inSentence: 'the United Kingdom',
      line: 'Detected from your location · decides which services and release dates you see',
      name: 'United Kingdom',
    });
    // by the names the web shows (`serviceName`), so both apps agree
    expect(body.selected.map((s: { name: string }) => s.name)).toEqual([
      'Netflix',
      'BBC iPlayer',
      'Apple TV+',
      'Prime Video',
      'Disney+',
      'ITVX',
    ]);
    expect(body.selected[0]).toEqual({
      connection: 'netflix',
      id: 8,
      logo: 'https://assets.test/img/st_prov_netflix.png',
      name: 'Netflix',
    });
    // TMDB's order, the member's picks included: the app leaves them out
    expect(body.providers.slice(0, 3).map((p: { id: number }) => p.id)).toEqual(
      [8, 38, 350],
    );
    expect(body.providers.find((p: { id: number }) => p.id === 584)).toEqual({
      connection: null,
      id: 584,
      logo: 'https://assets.test/img/set_prov_discovery.png',
      name: 'discovery+',
    });
    await expectContract('settings-services', 'member', body);
  });

  it('gives each service that can sync its row: Connect to sync beside × while it isn’t linked, nothing for one that can’t', async () => {
    const { syncNote, syncRows } = await (await read()).json();
    expect(syncNote).toEqual({
      lead: 'Connected services stay in your list while they sync. To remove one, disconnect it in',
      link: 'connected apps',
    });
    expect(syncRows.find((row: { id: number }) => row.id === 8)).toEqual({
      card: 'netflix',
      connect: 'Connect to sync',
      id: 8,
      line: null,
      manage: null,
      removable: true,
    });
    // ITVX (41) can't sync: a plain row
    expect(syncRows.some((row: { id: number }) => row.id === 41)).toBe(false);
    // the region's too, so one just added has its row
    expect(syncRows.some((row: { id: number }) => row.id === 582)).toBe(true);
  });

  /** rae's links in the API's one list, Plex receiving, and Plex among her services */
  const readLinked = async (
    connections: ReadonlyArray<Record<string, unknown>> | 'down',
  ): Promise<Response> => {
    const state = settingsOf(VIEWERS.rae.id);
    if (!state) {
      throw new Error('rae has no settings state');
    }
    const before = state.user;
    state.user = {
      ...before,
      watchProviders: [
        ...(before.watchProviders ?? []),
        {
          id: 538,
          logo: 'https://assets.test/img/plex.png',
          logoPath: '/plex.png',
          name: 'Plex',
        },
      ],
    };
    answerApiReads([/^\/me\/connections$/, /^\/webhook\//], ({ pathname }) => {
      if (pathname === '/webhook/type/plex/status') {
        return Response.json({
          connected: true,
          lastReceivedAt: LAST_SYNC,
          paused: false,
          urlWorks: true,
        });
      }
      return connections === 'down'
        ? Response.json({ message: 'down' }, { status: 503 })
        : Response.json({ connections });
    });
    try {
      return await read();
    } finally {
      state.user = before;
    }
  };

  it('words a linked service’s line as the web’s row, ↗ to its card in place of ×; Plex keeps ×', async () => {
    const res = await readLinked([
      link({ profileName: 'Robin', service: 'netflix' }),
      link({ service: 'bbc', status: 'signed-out' }),
      link({ lastSyncedAt: LAST_SYNC, service: 'disney', sync: null }),
    ]);
    expect(res.status).toBe(200);
    const body = await res.json();
    const row = (id: number) =>
      body.syncRows.find((one: { id: number }) => one.id === id);
    expect(row(8)).toEqual({
      card: 'netflix',
      connect: null,
      id: 8,
      line: {
        brand: '#e50914',
        danger: false,
        dot: 'receiving',
        moment: null,
        tail: '',
        text: 'Syncing · Robin',
      },
      manage: 'Manage Netflix in Connected apps',
      removable: false,
    });
    expect(row(38).line).toMatchObject({
      danger: true,
      dot: 'none',
      text: 'Signed out · reconnect',
    });
    // a manual sync's date, worded on the phone's clock, then its words
    expect(row(337).line).toMatchObject({
      dot: 'none',
      moment: { at: LAST_SYNC, prefix: '', style: 'day' },
      tail: ' · manual sync',
      text: 'Synced ',
    });
    expect(row(538)).toMatchObject({
      card: 'plex',
      connect: null,
      line: {
        dot: 'receiving',
        moment: { at: LAST_SYNC, prefix: '', style: 'day' },
      },
      manage: 'Manage Plex in Connected apps',
      removable: true,
    });
    // Apple TV+ isn't in the list: not linked
    expect(row(350)).toMatchObject({ connect: 'Connect to sync', line: null });
    await expectContract('settings-services', 'synced', body);
  });

  it('leaves the rows plain when the links can’t be read, and still answers the page', async () => {
    const res = await readLinked('down');
    expect(res.status).toBe(200);
    const { syncRows } = await res.json();
    expect(syncRows.map((row: { card: string }) => row.card)).toEqual(['plex']);
  });

  it('lists every country by name, as the web’s picker, without regions that are no country', async () => {
    const { countries } = await (await read()).json();
    expect(countries.length).toBeGreaterThan(240);
    expect(countries).toContainEqual({ code: 'NL', name: 'Netherlands' });
    expect(countries.some((c: { code: string }) => c.code === 'EU')).toBe(
      false,
    );
    const names = countries.map((c: { name: string }) => c.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('says the region was chosen when the phone is somewhere else', async () => {
    const { region } = await (await read('NL')).json();
    expect(region.code).toBe('GB');
    expect(region.chosen).toBe(true);
    expect(region.line).toBe(
      'Chosen by you · decides which services and release dates you see',
    );
  });

  it('without a saved country, lists where the phone is, not where the IP is', async () => {
    const state = settingsOf(VIEWERS.rae.id);
    if (!state) {
      throw new Error('rae has no settings state');
    }
    const before = state.user;
    state.user = { ...before, country: undefined };
    try {
      const req = appRequest('/me/watch-providers?region=DE', {
        viewer: VIEWERS.rae.id,
      });
      req.headers.set('x-vercel-ip-country', 'GB');
      const { region } = await (await GET(req, undefined)).json();
      expect(region.code).toBe('DE');
      expect(region.chosen).toBe(false);
      expect(region.line).toBe(
        'Detected from your location · decides which services and release dates you see',
      );
    } finally {
      state.user = before;
    }
  });

  it('is a failed read when the region’s services can’t be read', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      new URL(String(input)).pathname === '/discover/watch-providers'
        ? Promise.resolve(Response.json({}, { status: 503 }))
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await read();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('names Netflix with Ads apart from Netflix: its own pick, its own name and logo', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      new URL(String(input)).pathname === '/discover/watch-providers'
        ? Promise.resolve(
            Response.json([
              {
                id: 8,
                logo: 'https://assets.test/img/netflix.png',
                logoPath: '/netflix.png',
                name: 'Netflix',
              },
              {
                id: 1796,
                logo: 'https://assets.test/img/netflix-ads.png',
                logoPath: '/netflix-ads.png',
                name: 'Netflix Standard with Ads',
              },
            ]),
          )
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const { providers } = await (await read()).json();
    expect(providers).toEqual([
      {
        connection: 'netflix',
        id: 8,
        logo: 'https://assets.test/img/netflix.png',
        name: 'Netflix',
      },
      {
        connection: null,
        id: 1796,
        logo: 'https://assets.test/img/netflix-ads.png',
        name: 'Netflix Standard with Ads',
      },
    ]);
  });
});
