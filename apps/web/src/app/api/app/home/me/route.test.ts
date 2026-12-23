import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answerApiReads,
  appRequest,
  failApiReads,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';

import { expectContract } from '../../_lib/testing/contract';

const [{ FIXTURE_TODAY }, { settingsOf }, { VIEWERS }] = await Promise.all([
  import('../../../../../../e2e/fixtures/home/base.ts'),
  import('../../../../../../e2e/stub-api/fixtures/settings/store.ts'),
  import('../../../../../../e2e/stub-api/fixtures/show/store.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  vi.setSystemTime(Date.parse(`${FIXTURE_TODAY}T12:00:00Z`));
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/home/me', () => {
  it('returns the viewer’s personal Home overlay', async () => {
    const res = await GET(appRequest('/home/me'), undefined);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(Array.isArray(body.watchedIds)).toBe(true);
    expect(Array.isArray(body.watchlistIds)).toBe(true);
    expect(Array.isArray(body.hiddenIds)).toBe(true);
    expect(Array.isArray(body.startedIds)).toBe(true);
    await expectContract('home-me', 'member', body);
  });

  it('answers Home’s sections as the viewer’s own plan draws them', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/library-ids') {
        // finished Severance (Top Picks), Eric on the watchlist (Hidden gems)
        return Response.json({
          favorites: [],
          inProgress: [],
          started: [],
          stopped: [],
          watched: [95396],
          watchlist: [241554],
        });
      }
      return (
        stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const body = await (await GET(appRequest('/home/me'), undefined)).json();
    const own = (kind: string) =>
      body.sections.find((section: { kind: string }) => section.kind === kind);
    const ids = (kind: string) =>
      own(kind)?.items.map((tile: { id: number }) => tile.id);

    expect(ids('top-picks')?.slice(0, 3)).toEqual([249042, 125988, 245703]);
    expect(ids('top-picks')).not.toContain(95396);
    expect(own('top-picks').title).toBe('Top Picks for November');
    expect(ids('hidden-gems')?.slice(0, 2)).toEqual([60866, 99966]);
    // in the page's order, the viewer's own rows left to their own fields
    expect(
      body.sections.map((section: { kind: string }) => section.kind),
    ).toEqual([
      'spotlight',
      'top-picks',
      'pick-one',
      'binge-wall',
      'hidden-gems',
      'feature',
      'new-this-week',
      'premieres',
    ]);
  });

  it('puts the viewer’s own on What to binge, and draws everyone’s without them when their read fails', async () => {
    const wallsOf = async () => {
      const body = await (await GET(appRequest('/home/me'), undefined)).json();
      const { bingeWalls } = body.sections.find(
        ({ kind }: { kind: string }) => kind === 'binge-wall',
      );
      return Object.fromEntries(
        bingeWalls.map(
          ({
            key,
            picks,
          }: {
            key: string;
            picks: ReadonlyArray<{
              label: string;
              own: string | null;
              show: { title: string };
            }>;
          }) => [key, picks.map(({ own, show }) => [show.title, own])],
        ),
      );
    };
    const theirs = await wallsOf();
    // a season they're in, though Continue watching draws it
    expect(theirs.tonight[0]).toEqual(['Dexter: Resurrection', 'watching']);
    expect(theirs.month[0]).toEqual(['The Expanse', 'watchlist']);

    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      new URL(String(input)).pathname === '/me/home/binge-wall'
        ? Promise.resolve(Response.json({}, { status: 500 }))
        : (stub?.(input, init) ??
          Promise.reject(new Error('unexpected unmocked fetch'))),
    );
    const everyones = await wallsOf();
    expect(everyones.tonight).toHaveLength(3);
    expect(
      everyones.tonight.every(([, own]: [string, string | null]) => !own),
    ).toBe(true);
  });

  it('words a Versus toy for the viewer: its pairs are ones they haven’t seen', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/home/toy') {
        url.searchParams.set('kind', 'versus');
      }
      return (
        stub?.(url.href, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const body = await (await GET(appRequest('/home/me'), undefined)).json();
    const toy = body.sections.find(
      (section: { kind: string }) => section.kind === 'toy',
    );
    expect(toy?.toy.versus.line).toBe(
      'Similar, and you haven’t seen either. Which first?',
    );
  });

  it('leaves out a row the viewer’s plan draws nothing in', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    const topPicks = [
      95396, 249042, 125988, 245703, 194764, 202555, 87917, 113988, 95480,
      133956, 56570, 84958,
    ];
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/library-ids') {
        return Response.json({
          favorites: [],
          inProgress: [],
          started: [],
          stopped: [],
          watched: topPicks,
          watchlist: [],
        });
      }
      return (
        stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const body = await (await GET(appRequest('/home/me'), undefined)).json();
    expect(
      body.sections.map((section: { kind: string }) => section.kind),
    ).not.toContain('top-picks');
  });

  it('words each Continue watching card’s facts line as the web’s card does', async () => {
    const res = await GET(appRequest('/home/me'), undefined);
    const body = await res.json();
    const factsOf = (title: string) =>
      body.continueWatching.items.find(
        (item: { title: string }) => item.title === title,
      )?.facts;
    // airing: runtime, Latest episode (wide only), the season's next date
    expect(factsOf('Dexter: Resurrection')).toEqual([
      {
        highlight: false,
        icon: 'clock',
        kind: 'runtime',
        text: '58m',
        wideOnly: false,
      },
      {
        highlight: true,
        icon: 'onAir',
        kind: 'latest',
        text: 'Latest episode',
        wideOnly: true,
      },
      {
        highlight: false,
        icon: 'calendar',
        kind: 'next',
        text: 'Next Tue Nov 17',
        wideOnly: false,
      },
    ]);
    // a finale: runtime, Season finale, Next season TBA
    expect(factsOf('Black Doves')).toEqual([
      {
        highlight: false,
        icon: 'clock',
        kind: 'runtime',
        text: '52m',
        wideOnly: false,
      },
      {
        highlight: true,
        icon: 'flag',
        kind: 'finale',
        text: 'Season finale',
        wideOnly: true,
      },
      {
        highlight: false,
        icon: 'calendar',
        kind: 'next',
        text: 'Next season TBA',
        wideOnly: false,
      },
    ]);
    // a season out in full: Aired month, runtime, what is left; another
    // season's date is no next of this one
    expect(factsOf('The Chosen')).toEqual([
      {
        highlight: false,
        icon: 'calendar',
        kind: 'aired',
        text: 'Aired Oct 2026',
        wideOnly: false,
      },
      {
        highlight: false,
        icon: 'clock',
        kind: 'runtime',
        text: '58m',
        wideOnly: false,
      },
      {
        highlight: false,
        icon: 'season',
        kind: 'left',
        text: '4 left · 3h 52m',
        wideOnly: false,
      },
    ]);
  });

  it('words the sync note and each card’s last watched line as the web’s Continue watching does', async () => {
    const now = Date.now();
    const dayAgo = now - 86_400_000;
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/connections') {
        // last night's BBC iPlayer sync brought one episode in
        const at = now - 4 * 3_600_000;
        return Response.json({
          connections: [
            {
              lastSyncedAt: at,
              profileName: null,
              service: 'bbc',
              status: 'ok',
              sync: {
                error: null,
                films: 0,
                finishedAt: at,
                nightly: true,
                notThisShow: 0,
                requestedAt: at - 1000,
                skipped: 0,
                stalled: false,
                state: 'ok',
                unresolved: 0,
                unresolvedOverflow: 0,
                written: 1,
              },
              unresolvedCount: 0,
            },
          ],
        });
      }
      const answer = await (stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch')));
      if (url.pathname !== '/me/overview') {
        return answer;
      }
      // the card synced from BBC iPlayer last night, the first row from
      // Netflix three days ago, the second marked here
      const overview = await answer.json();
      const sources = ['bbc-sync', 'netflix-sync', 'here'];
      const ages = [dayAgo, now - 3 * 86_400_000, dayAgo];
      overview.upNext = overview.upNext.map(
        (item: Record<string, unknown>, index: number) =>
          index < sources.length
            ? {
                ...item,
                lastWatchedAt: ages[index],
                lastWatchedCode: 'S01E01',
                lastWatchedSource: sources[index],
              }
            : item,
      );
      return Response.json(overview);
    });
    const body = await (await GET(appRequest('/home/me'), undefined)).json();

    expect(body.syncNote).toEqual({
      connectedApp: null,
      history: { from: 'bbc-sync' },
      parts: [
        { at: now - 4 * 3_600_000, kind: 'night', text: '' },
        { at: null, kind: 'sep', text: ' · ' },
        { at: null, kind: 'strong', text: '1 episode' },
        { at: null, kind: 'text', text: ' from BBC iPlayer' },
      ],
      tone: 'calm',
    });
    const [card, synced, marked] = body.continueWatching.items;
    // the episode, the service and the instant: the day is the app's to word
    // on its own clock, as tomorrow's paint of this answer would get it wrong
    expect(card).toMatchObject({
      lastWatchedAt: dayAgo,
      lastWatchedCode: 'S01E01',
      lastWatchedService: 'BBC iPlayer',
    });
    expect(synced).toMatchObject({
      lastWatchedAt: now - 3 * 86_400_000,
      lastWatchedService: 'Netflix',
    });
    // marked here: no service
    expect(marked).toMatchObject({
      lastWatchedAt: dayAgo,
      lastWatchedService: null,
    });
    await expectContract('home-me', 'member-synced', body);
  });

  it('leads a service that needs the viewer to its Connected apps card', async () => {
    const at = Date.now() - 4 * 3_600_000;
    answerApiReads(['/me/connections'], () =>
      Response.json({
        connections: [
          {
            lastSyncedAt: at,
            profileName: null,
            service: 'netflix',
            status: 'signed-out',
            sync: null,
            unresolvedCount: 0,
          },
        ],
      }),
    );
    const body = await (await GET(appRequest('/home/me'), undefined)).json();

    expect(body.syncNote).toMatchObject({
      connectedApp: { service: 'netflix' },
      history: null,
      tone: 'need',
    });
    await expectContract('home-me', 'member-service-needs-you', body);
  });

  it('sends no sync note without Continue watching: the note sits in its head', async () => {
    const now = Date.now();
    const at = now - 4 * 3_600_000;
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/connections') {
        return Response.json({
          connections: [
            {
              lastSyncedAt: at,
              profileName: null,
              service: 'bbc',
              status: 'ok',
              sync: {
                error: null,
                films: 0,
                finishedAt: at,
                nightly: true,
                notThisShow: 0,
                requestedAt: at - 1000,
                skipped: 0,
                stalled: false,
                state: 'ok',
                unresolved: 0,
                unresolvedOverflow: 0,
                written: 0,
              },
              unresolvedCount: 0,
            },
          ],
        });
      }
      const answer = await (stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch')));
      if (url.pathname !== '/me/overview') {
        return answer;
      }
      return Response.json({ ...(await answer.json()), upNext: [] });
    });
    const body = await (await GET(appRequest('/home/me'), undefined)).json();

    expect(body.continueWatching).toBeNull();
    expect(body.syncNote).toBeNull();
  });

  describe('a first sync’s strip', () => {
    const run = (overrides: Record<string, unknown>) => ({
      error: null,
      films: 0,
      finishedAt: null,
      nightly: false,
      notThisShow: 0,
      requestedAt: Date.now() - 60_000,
      since: null,
      skipped: 0,
      stalled: false,
      state: 'running',
      unresolved: 0,
      unresolvedOverflow: 0,
      written: 9,
      ...overrides,
    });
    const linked = (sync: Record<string, unknown>, recent: unknown[] = []) => {
      const connection = {
        lastSyncedAt: null,
        profileName: 'Robin',
        service: 'netflix',
        status: 'ok',
        sync,
        unresolvedCount: 0,
      };
      const reads: string[] = [];
      answerApiReads([/^\/me\/connections(\/.*)?$/], ({ pathname }) => {
        reads.push(pathname);
        return pathname === '/me/connections'
          ? Response.json({ connections: [connection] })
          : Response.json({
              ...connection,
              connected: true,
              latest: null,
              recent,
              resumeFrom: null,
              total: null,
              week: recent,
            });
      });
      return reads;
    };

    it('shows a first sync under way in the pass’s colours, with the series so far, beside Continue watching', async () => {
      const reads = linked(run({}), [
        {
          episodeNumber: 2,
          episodeTitle: 'Hands',
          seasonNumber: 1,
          seriesId: 136315,
          title: 'The Bear',
          watchedAt: Date.now() - 3_600_000,
        },
      ]);
      const body = await (await GET(appRequest('/home/me'), undefined)).json();
      expect(reads).toContain('/me/connections/netflix');
      expect(body.continueWatching).not.toBeNull();
      expect(body.syncStrip).toMatchObject({
        colours: { brand: '#e50914', lit: 0.46, lit2: 0.16 },
        count: 9,
        kind: 'running',
        line: [
          { at: null, kind: 'strong', text: '9 episodes' },
          { at: null, kind: 'text', text: ' so far' },
        ],
        posters: [{ seriesId: 136315 }],
        service: 'netflix',
        title: [
          { at: null, kind: 'strong', text: 'Netflix' },
          { at: null, kind: 'text', text: ' is bringing in your history' },
        ],
      });
      await expectContract('home-me', 'member-first-sync', body);
    });

    it('says the first sync is done for the rest of the day, with its series', async () => {
      linked(
        run({
          finishedAt: Date.now() - 60_000,
          series: 3,
          state: 'ok',
          written: 12,
        }),
      );
      const { syncStrip } = await (
        await GET(appRequest('/home/me'), undefined)
      ).json();
      expect(syncStrip).toMatchObject({
        kind: 'first-done',
        line: [
          { kind: 'strong', text: '12 episodes' },
          { kind: 'text', text: ' from 3 series' },
        ],
        posters: [],
      });
    });

    it('reads no status and sends no strip without a first sync', async () => {
      const reads = linked(
        run({ finishedAt: Date.now(), since: undefined, state: 'ok' }),
      );
      const body = await (await GET(appRequest('/home/me'), undefined)).json();
      expect(body.syncStrip).toBeNull();
      expect(reads).toEqual(['/me/connections']);
    });
  });

  it('includes library.started and excludes watchlist-only series from startedIds', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/library-ids') {
        return Response.json({
          favorites: [],
          inProgress: [136315],
          started: [900004],
          stopped: [],
          watched: [34307],
          watchlist: [76331],
        });
      }
      return (
        stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const res = await GET(appRequest('/home/me'), undefined);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.startedIds).toEqual([34307, 136315, 900004]);
    expect(body.startedIds).not.toContain(76331);
  });

  it('draws Continue watching and This week as read, neither failed', async () => {
    const body = await (await GET(appRequest('/home/me'), undefined)).json();
    expect(body.continueWatching).not.toBeNull();
    expect(body.continueWatchingFailed).toBe(false);
    expect(body.thisWeekFailed).toBe(false);
  });

  it('sends the In progress badge as the web’s lane draws it: every series in progress after the Up next one', async () => {
    const body = await (await GET(appRequest('/home/me'), undefined)).json();
    const { count, laneCount } = body.continueWatching;
    expect(count).toBe(10);
    expect(laneCount).toBe(9);
  });

  it('fails Continue watching and This week in place when their read fails, never an empty row', async () => {
    failApiReads('/me/overview');
    const res = await GET(appRequest('/home/me'), undefined);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.continueWatching).toBeNull();
    expect(body.continueWatchingFailed).toBe(true);
    expect(body.thisWeek).toEqual([]);
    expect(body.thisWeekFailed).toBe(true);
    await expectContract('home-me', 'continue-failed', body);
  });

  it('answers Finish setting up beside Continue watching, whose failure stays its own', async () => {
    const { PEOPLE } = await import(
      '../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
    );
    const nina = PEOPLE.nina.user as { createdAt: string };
    const createdAt = nina.createdAt;
    nina.createdAt = '2026-11-12T11:00:00.000Z';
    try {
      failApiReads('/me/overview');
      const body = await (
        await GET(
          appRequest('/home/me', { viewer: PEOPLE.nina.user.id }),
          undefined,
        )
      ).json();
      expect(body.setup).toMatchObject({ title: 'Finish setting up' });
      expect(body.setup.empty.thisWeek.part).toBe('watching');
      expect(body.continueWatchingFailed).toBe(true);
      expect(body.thisWeekFailed).toBe(true);
    } finally {
      nina.createdAt = createdAt;
    }
  });

  describe('Finish setting up’s read', () => {
    const setupReads = () =>
      vi
        .mocked(fetch)
        .mock.calls.filter(
          ([input]) => new URL(String(input)).pathname === '/me/setup',
        ).length;

    const homeOfNina = async () => {
      const { PEOPLE } = await import(
        '../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
      );
      const { id } = PEOPLE.nina.user;
      return {
        nina: PEOPLE.nina.user as { createdAt: string },
        read: async () =>
          (await GET(appRequest('/home/me', { viewer: id }), undefined)).json(),
        settings: settingsOf(id),
      };
    };

    it('skips GET /me/setup for a member whose card is known closed', async () => {
      const { read, settings } = await homeOfNina();
      if (!settings) {
        throw new Error('nina has no settings state');
      }
      const user = settings.user;
      // what `GET /me` answers: setup closed on its card
      settings.user = { ...user, welcomeDismissedAt: Date.now() };
      try {
        const body = await read();
        expect(body.setup).toBeNull();
        expect(setupReads()).toBe(0);
      } finally {
        settings.user = user;
      }
    });

    it('still asks for a member whose card may be open', async () => {
      const { nina, read } = await homeOfNina();
      const createdAt = nina.createdAt;
      nina.createdAt = '2026-11-12T11:00:00.000Z';
      try {
        const body = await read();
        expect(body.setup).toMatchObject({ title: 'Finish setting up' });
        expect(setupReads()).toBe(1);
      } finally {
        nina.createdAt = createdAt;
      }
    });
  });

  it('requires a signed-in viewer', async () => {
    const res = await GET(appRequest('/home/me', { viewer: null }), undefined);
    expect(res.status).toBe(401);
  });

  it('passes AccountGone through so the app signs out instead of caching empty state', async () => {
    const state = settingsOf(VIEWERS.kit.id);
    if (!state) {
      throw new Error('kit has no settings state');
    }
    state.deletionRequestedAt = Date.now();
    try {
      const res = await GET(
        appRequest('/home/me', { viewer: VIEWERS.kit.id }),
        undefined,
      );
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'AccountGone' });
    } finally {
      delete state.deletionRequestedAt;
    }
  });

  it('fails with 502 instead of caching empty library state when library-ids fails', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/library-ids') {
        return Response.json({ message: 'Outage' }, { status: 500 });
      }
      return (
        stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const res = await GET(appRequest('/home/me'), undefined);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});
