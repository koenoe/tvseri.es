/**
 * Disney+'s API as the research recorded it (30 Nov 2026), in memory: the
 * refresh mutation (a new refresh token each time, the old one still good),
 * GraphQL `me`, the explore pages (`globalNav`, pages, series pages with only
 * the focused season filled, seasons), `userState` v1.3 (1,000 pids a call,
 * dates only for titles played) and the partner Continue Watching feed.
 * Titles, tokens and ids are made up. The refused refresh's shape was never
 * recorded: a GraphQL error with the code public clients read
 * (`token.service.invalid.grant`) is the assumption.
 */

export type FakeTile = Readonly<{
  /** Episodes only */
  episode?: number;
  id: string;
  kind: 'episode' | 'film';
  pid: string;
  /** Seconds */
  runtime?: number;
  season?: number;
  /** An episode's series: its tile names it as the playback action does */
  seriesId?: string;
  title: string;
}>;

export type FakeState = Readonly<{
  percent: number;
  playhead: number;
  secondsRemaining: number;
  /** ISO; absent for a title never played */
  timestamp?: string;
}>;

export type FakeSeries = Readonly<{
  id: string;
  name: string;
  pid: string;
  /** The first is the focused season: the only one sent with the page */
  seasons: ReadonlyArray<
    Readonly<{ episodes: ReadonlyArray<FakeTile>; id: string }>
  >;
}>;

export type FakeCwItem = Readonly<{
  durationMs: number;
  episode?: Readonly<{ episode: number; season: number; title: string }>;
  id: string;
  /** Epoch ms; the request time for a 0% "Watch Next" pointer */
  lastEngagement: number;
  percent: number;
  seriesId?: string;
  title: string;
}>;

const API = 'https://disney.api.edge.bamgrid.com';
export const DISNEY_CLIENT_KEY_SEEN =
  'ZGlzbmV5JmJyb3dzZXImMS4wLjA.Cu56AgSfBTDag5NiRA81oLHkDZfu5L3CKadnefEAY84';
export const REFRESH_TOKEN = 'fake-refresh-0';
const STATES_PER_CALL = 1000;

export type FakeDisney = ReturnType<typeof fakeDisney>;

export const fakeDisney = () => {
  const state = {
    calls: [] as Array<Readonly<{ body: unknown; url: URL }>>,
    continueWatching: [] as FakeCwItem[],
    /** The session's country; null leaves `extensions.sdk.session` out */
    country: 'GB' as string | null,
    /** Answers a request with this status and body instead, once each */
    failNext: [] as Array<
      Readonly<{
        match: (url: URL, body: unknown) => boolean;
        status: number;
        text: string;
      }>
    >,
    issued: 0,
    /** Display text and deeplink of each navigation page, by id */
    nav: [] as Array<Readonly<{ id: string; name: string }>>,
    /** Hub and collection pages: their tiles and the pages they link to */
    pages: new Map<
      string,
      Readonly<{
        links: ReadonlyArray<Readonly<{ pageId: string; style: string }>>;
        tiles: ReadonlyArray<FakeTile>;
      }>
    >(),
    profiles: [
      {
        attributes: { kidsModeEnabled: false },
        id: 'profile-koen',
        name: 'Koen',
      },
      {
        attributes: { kidsModeEnabled: true },
        id: 'profile-kids',
        name: 'Kids',
      },
    ],
    /** Refresh tokens still good, and the profile each was minted for */
    refreshTokens: new Map<string, string>([[REFRESH_TOKEN, 'profile-koen']]),
    series: new Map<string, FakeSeries>(),
    /** Access tokens, by the profile they read */
    sessions: new Map<string, string>(),
    states: new Map<string, FakeState>(),
  };

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      headers: { 'content-type': 'application/json' },
      status,
    });
  const unauthorised = () =>
    json(
      {
        errors: [{ code: 'access-token.invalid', description: 'auth.missing' }],
      },
      401,
    );
  const notFound = () =>
    json(
      { errors: [{ code: 'not.found', description: 'Resource not found' }] },
      404,
    );

  const tileJson = (tile: FakeTile, seriesName?: string) => ({
    actions: [
      {
        type: 'playback',
        ...(tile.seriesId && {
          partnerFeed: { evaSeriesEntityId: tile.seriesId },
        }),
      },
      { pageId: `entity-${tile.id}`, pageStyle: { name: 'details_standard' } },
    ],
    id: tile.id,
    personalization: { pid: tile.pid, userState: { inWatchlist: false } },
    type: 'view',
    visuals:
      tile.kind === 'episode'
        ? {
            durationMs: (tile.runtime ?? 0) * 1000,
            episodeNumber: String(tile.episode),
            episodeTitle: tile.title,
            seasonNumber: String(tile.season),
            title: seriesName ?? 'Series',
          }
        : {
            ...(tile.runtime && { durationMs: tile.runtime * 1000 }),
            title: tile.title,
          },
  });

  const seriesTile = (series: FakeSeries) => ({
    actions: [
      {
        pageId: `entity-${series.id}`,
        pageStyle: { name: 'details_standard' },
      },
    ],
    id: series.id,
    personalization: { pid: series.pid },
    type: 'view',
    visuals: { title: series.name },
  });

  const globalNav = () =>
    json({
      data: {
        globalNav: {
          items: state.nav.map(({ id, name }) => ({
            actions: [{ pageId: id, type: 'browse' }],
            deeplinkId: name.toLowerCase(),
            pageId: id,
            visuals: { displayText: name },
          })),
        },
      },
    });

  const isSeriesPage = (id: string) =>
    state.nav.some((page) => page.id === id && page.name === 'Series');

  const page = (id: string) => {
    if (id.startsWith('entity-') && state.series.has(id.slice(7))) {
      const series = state.series.get(id.slice(7)) as FakeSeries;
      return json({
        data: {
          page: {
            containers: [
              {
                seasons: series.seasons.map((season, at) => ({
                  id: season.id,
                  items:
                    at === 0
                      ? season.episodes.map((tile) =>
                          tileJson(tile, series.name),
                        )
                      : [],
                  pagination: { totalCount: season.episodes.length },
                  visuals: { name: `Season ${at + 1}` },
                })),
                type: 'episodes',
              },
            ],
            id,
            personalization: { pid: series.pid },
            visuals: { title: series.name },
          },
        },
      });
    }
    const hub = state.pages.get(id);
    if (!hub && !isSeriesPage(id)) {
      return notFound();
    }
    const items = isSeriesPage(id)
      ? [...state.series.values()].map(seriesTile)
      : (hub?.tiles ?? []).map((tile) => tileJson(tile));
    return json({
      data: {
        page: {
          containers: [
            { items, set: { setStyle: 'standard_art' }, type: 'set' },
            {
              items: (hub?.links ?? []).map(({ pageId, style }) => ({
                pageId,
                pageStyle: { name: style },
                type: 'set',
              })),
              type: 'set',
            },
          ],
          id,
          visuals: { title: 'Hub' },
        },
      },
    });
  };

  const season = (id: string) => {
    for (const series of state.series.values()) {
      const found = series.seasons.find((each) => each.id === id);
      if (found) {
        return json({
          data: {
            season: {
              id,
              items: found.episodes.map((tile) => tileJson(tile, series.name)),
              pagination: {
                hasMore: false,
                totalCount: found.episodes.length,
              },
            },
          },
        });
      }
    }
    return notFound();
  };

  const userState = (body: unknown) => {
    const pids = (body as { pids?: unknown })?.pids;
    if (!Array.isArray(pids) || pids.length === 0) {
      return json({ errors: [{ code: 'bad.request' }] }, 400);
    }
    if (pids.length > STATES_PER_CALL) {
      return json({ errors: [{ code: 'too.many.pids' }] }, 400);
    }
    const entityStates: Record<string, unknown> = {};
    for (const pid of new Set(pids as string[])) {
      const known = state.states.get(pid);
      entityStates[pid] = known
        ? {
            playhead: known.playhead,
            progress: {
              progressPercentage: known.percent,
              secondsRemaining: known.secondsRemaining,
            },
            ...(known.timestamp && { timestamp: known.timestamp }),
          }
        : { playhead: 0, progress: { progressPercentage: 0 } };
    }
    return json({ data: { entityStates } });
  };

  const continueWatching = () =>
    json({
      data: {
        continueWatching: {
          items: state.continueWatching.map((item) => ({
            browse: {
              pageId: `entity-${item.seriesId ?? item.id}`,
            },
            durationMs: item.durationMs,
            id: item.id,
            title: item.title,
            type: item.episode ? 'episode' : 'movie',
            watchHistory: {
              lastEngagementEpochMs: item.lastEngagement,
              progressPercentage: item.percent,
            },
            ...(item.episode && {
              episodicMetadata: {
                episodeNumber: item.episode.episode,
                episodeTitle: item.episode.title,
                seasonNumber: item.episode.season,
              },
            }),
          })),
        },
      },
    });

  const refresh = (body: unknown, headers: Headers) => {
    if (
      headers.get('authorization') !== DISNEY_CLIENT_KEY_SEEN ||
      headers.get('x-disney-identity-operation') !== 'refreshToken'
    ) {
      return json({ errors: [{ code: 'unauthorized' }] }, 401);
    }
    // As production answered (1 Dec 2026) a refresh without the sign-in
    // client the web app names: a 200, no token
    if (
      headers.get('x-disney-identity-client-id') !== 'DTCI-DISNEYPLUS.WEB' ||
      !/^javascript\/[a-z]+\/[a-z]+$/.test(
        headers.get('x-bamsdk-platform') ?? '',
      ) ||
      headers.get('x-bamsdk-platform') === 'javascript/macosx/desktop'
    ) {
      return json({
        data: null,
        errors: [{ extensions: { code: 'token.service.unauthorized.client' } }],
        extensions: { sdk: { session: null, token: null } },
      });
    }
    const given = (
      body as { variables?: { input?: { refreshToken?: string } } }
    )?.variables?.input?.refreshToken;
    const profileId = given ? state.refreshTokens.get(given) : undefined;
    if (!profileId) {
      return json({
        data: null,
        errors: [
          {
            // Disney's code for a refused refresh token, as public clients read it
            extensions: { code: 'token.service.invalid.grant' },
            message: 'Refresh token is invalid',
          },
        ],
      });
    }
    state.issued += 1;
    // Tokens are profile-bound: a switch in the browser mints a new pair
    const now = profileId;
    const accessToken = `fake-access-${state.issued}`;
    const refreshToken = `fake-refresh-${state.issued}`;
    state.sessions.set(accessToken, now);
    // The old token keeps working: each copy mints its own
    state.refreshTokens.set(refreshToken, now);
    return json({
      data: { refreshToken: { activeSession: { sessionId: 'session-1' } } },
      extensions: {
        sdk: {
          token: { accessToken, expiresIn: 14_400, refreshToken },
          ...(state.country && {
            session: {
              inSupportedLocation: true,
              location: { countryCode: state.country },
              profile: {
                id: now,
                kidsModeEnabled:
                  state.profiles.find(({ id }) => id === now)?.attributes
                    .kidsModeEnabled ?? false,
              },
            },
          }),
        },
      },
    });
  };

  const me = (headers: Headers) => {
    const profileId = state.sessions.get(
      headers.get('authorization')?.replace(/^Bearer /, '') ?? '',
    );
    if (!profileId) {
      return unauthorised();
    }
    const profile = state.profiles.find(({ id }) => id === profileId);
    return json({
      data: {
        me: { account: { activeProfile: profile ?? null } },
      },
    });
  };

  const fetch = async (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    const body =
      typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    state.calls.push({ body, url });
    const failure = state.failNext.findIndex(({ match }) => match(url, body));
    if (failure !== -1) {
      const [fail] = state.failNext.splice(failure, 1);
      return new Response(fail?.text, { status: fail?.status });
    }
    if (url.origin !== API) {
      throw new Error(`unexpected host ${url.origin}`);
    }
    if (url.pathname === '/graph/v1/device/graphql') {
      return refresh(body, headers);
    }
    if (url.pathname === '/v1/public/graphql') {
      return me(headers);
    }
    const token = headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
    if (!state.sessions.has(token)) {
      return unauthorised();
    }
    const path = url.pathname;
    if (path === '/explore/v1.21/globalNav') {
      return globalNav();
    }
    if (path.startsWith('/explore/v1.21/page/')) {
      return page(decodeURIComponent(path.slice(20)));
    }
    if (path.startsWith('/explore/v1.21/season/')) {
      return season(decodeURIComponent(path.slice(22)));
    }
    if (path === '/explore/v1.3/userState' && init?.method === 'POST') {
      return userState(body);
    }
    if (path === '/explore/v1.21/partner/continueWatching') {
      return continueWatching();
    }
    return notFound();
  };

  /** The calls to one explore path, for counting */
  const callsTo = (fragment: string) =>
    state.calls.filter(({ url }) => url.pathname.includes(fragment));

  /** Home and the Series page, as every market's navigation has them */
  const HOME = 'page-home-0000000000000000000000000000000000';
  const seedNavigation = () => {
    state.nav.push(
      { id: HOME, name: 'Home' },
      { id: 'page-series-00000000000000000000000000000000', name: 'Series' },
    );
    state.pages.set(HOME, { links: [], tiles: [] });
  };

  /** A series on the Series page; `seasons` are their episode counts */
  const addSeries = (
    id: string,
    name: string,
    seasons: ReadonlyArray<number>,
    runtime = 1500,
  ): FakeSeries => {
    const series: FakeSeries = {
      id,
      name,
      pid: pidOf(id),
      seasons: seasons.map((count, at) => ({
        episodes: Array.from({ length: count }, (_, n) => {
          const episodeId = `${id}-s${at + 1}e${n + 1}`;
          return {
            episode: n + 1,
            id: episodeId,
            kind: 'episode' as const,
            pid: pidOf(episodeId),
            runtime,
            season: at + 1,
            seriesId: id,
            title: `${name} episode ${n + 1}`,
          };
        }),
        id: `${id}-season-${at + 1}`,
      })),
    };
    state.series.set(id, series);
    return series;
  };

  /** Tiles on Home: films, and episodes whose series the tile doesn't name */
  const addToHome = (...tiles: ReadonlyArray<FakeTile>) => {
    const home = state.pages.get(HOME) ?? { links: [], tiles: [] };
    state.pages.set(HOME, { ...home, tiles: [...home.tiles, ...tiles] });
  };

  const play = (pid: string, played: FakeState) => {
    state.states.set(pid, played);
  };

  return {
    addSeries,
    addToHome,
    callsTo,
    fetch,
    play,
    seedNavigation,
    state,
  };
};

export const filmTile = (id: string, title: string, runtime = 6000) => ({
  id,
  kind: 'film' as const,
  pid: pidOf(id),
  runtime,
  title,
});

/** A pid as long as Disney's (base64 of four ids): only its shape matters */
export const pidOf = (id: string) =>
  Buffer.from(`${id}::${id}-avail::${id}-x::NULL`).toString('base64');
