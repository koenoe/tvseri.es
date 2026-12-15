/**
 * HBO Max's bolt API as the research recorded it (30 Nov 2026), in memory:
 * the cookie-to-bearer swap, the routing bootstrap, `/users/me` with its
 * session state, the catalogue listing with its 20-row pages and 10,000-row
 * window, naming by id, the markers service that reads only the first
 * 150 ids and answers a wrong market or a signed-out bearer with `[]`, and
 * My Stuff's Continue Watching collection, fetched by its alias.
 * Tokens and ids are made up.
 *
 * Since 3 Dec 2026 the listing's episodes link only their season (the
 * production log's row keys, below), and `include=season` sends no season
 * along (production, 3-4 Dec). Verified 15 Dec 2026: `/content/seasons`
 * returns 404; `/content/shows?filter[showType]=SERIES` and `MINISERIES`
 * return every show with both `attributes.name` and `relationships.seasons`,
 * and `/cms/routes/video/watch/:id?include=default` links an episode's show.
 */

export type FakeVideo = Readonly<{
  episodeNumber: number | null;
  /** Epoch ms */
  firstAvailable: number;
  id: string;
  name: string;
  seasonNumber: number | null;
  showId: string | null;
  videoType: 'EPISODE' | 'MOVIE' | 'CLIP';
}>;

export type FakeMarker = Readonly<{
  /** ISO, as sent */
  created: string;
  position: number;
  runtime: number;
}>;

/** A token shaped as HBO Max's bearers are: a JWT, unsigned here */
export const fakeJwt = (claims: Readonly<Record<string, unknown>>) =>
  [{ alg: 'RS256', typ: 'JWT' }, claims]
    .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
    .concat('fake-signature')
    .join('.');

const SIGNED_IN_COOKIE = 'signed-in-cookie';
export const MEMBER = 'USERID:bolt:fake-member';
export const BEARER = fakeJwt({
  anonymous: false,
  jti: 'fake-1',
  sub: MEMBER,
});
const ANONYMOUS_BEARER = fakeJwt({
  anonymous: true,
  jti: 'fake-anonymous',
  sub: 'USERID:bolt:fake-anonymous',
});

const PAGE_ROWS_CAP = 10_000;
/** Past this many ids in a path, the markers service reads no further */
const MARKERS_READ = 150;

export type FakeHbo = ReturnType<typeof fakeHbo>;

export const fakeHbo = () => {
  const state = {
    /** The signed-in bearer the API takes now */
    bearer: BEARER,
    calls: [] as URL[],
    /** Video ids on Continue Watching, as the rail orders them */
    continueWatching: [] as string[],
    /** Whether the rail links each video's show: the research didn't say */
    continueWatchingShows: true,
    /** Answers a request with this status and body instead, once each */
    failNext: [] as Array<
      Readonly<{ match: (url: URL) => boolean; status: number; text: string }>
    >,
    homeMarket: 'emea',
    /** By-id rows (`filter[id]`) link their season: unverified */
    idRowsLinkSeason: true,
    /**
     * By-id rows (`filter[id]`) still link their show. Production's of 3-4 Dec
     * 2026 link only their season (the season and nightly tests turn this
     * off); on, it keeps naming's older tests as they were
     */
    idRowsLinkShow: true,
    /** Whether naming sends the shows along (`include=show`); unverified */
    includeShows: true,
    issued: 0,
    /** The listing's episodes link their show (before 3 Dec) or only their season */
    listingLinks: 'season' as 'season' | 'show',
    markers: new Map<string, FakeMarker>(),
    /** Show ids classified as MINISERIES instead of SERIES */
    miniseries: new Set<string>(),
    profiles: [
      { ageRestricted: false, id: 'profile-alex', name: 'Alex' },
      { ageRestricted: false, id: 'profile-beth', name: 'Beth' },
      { ageRestricted: true, id: 'profile-kids', name: 'Kids' },
    ],
    /**
     * A `Set-Cookie` line the next answer on a path carries, once; with
     * `bearer`, the API takes only that bearer from then on
     */
    renewals: new Map<string, Readonly<{ bearer?: string; line: string }>>(),
    /** The bootstrap's own answer, for a changed or hostile one */
    routing: null as Record<string, unknown> | null,
    selectedProfileId: 'profile-alex' as string | null,
    shows: new Map<string, string>(),
    /** `/content/shows` rows carry `relationships.seasons` (verified 15 Dec 2026) */
    showsLinkSeasons: true,
    /** States the API still takes; a fresh one is issued per `/users/me` */
    states: new Set<string>(),
    territory: 'GB',
    videos: [] as FakeVideo[],
  };

  const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
    new Response(JSON.stringify(body), {
      headers: { 'content-type': 'application/json', ...headers },
      status,
    });
  const error = (status: number, code: string, detail: string) =>
    json({ errors: [{ code, detail, status: String(status) }] }, status);

  const bearerOf = (headers: Headers) =>
    headers.get('authorization')?.replace(/^Bearer /, '') ?? null;

  const kindOf = (video: FakeVideo) =>
    video.videoType === 'MOVIE' ? 'feature' : 'episode';

  /** A show's season, as its own resource */
  const seasonOf = ({ seasonNumber, showId }: FakeVideo) =>
    showId ? `season-${showId}-${seasonNumber ?? 0}` : null;

  const link = (id: string, type: string) => ({ data: { id, type } });

  const relationshipsOf = (
    video: FakeVideo,
    linksShow: boolean,
    linksSeason = true,
  ) => {
    const season = linksSeason ? seasonOf(video) : null;
    return {
      creditGroups: { data: [] },
      edit: link(`edit-${video.id}`, 'edit'),
      images: { data: [] },
      ratingDescriptors: { data: [] },
      ratings: { data: [] },
      ...(season && { season: link(season, 'season') }),
      ...(linksShow && video.showId && { show: link(video.showId, 'show') }),
    };
  };

  /**
   * Built once per catalogue size: a night reads about 20,000 videos in
   * hundreds of requests, and sorting or indexing them per request was most of
   * a test's time. Tests only add videos, so the size says when to rebuild.
   */
  let index: Readonly<{
    byId: Map<string, FakeVideo>;
    pages: Map<string, FakeVideo[]>;
    size: number;
    sorted: FakeVideo[];
  }> | null = null;
  const catalogue = () => {
    if (index?.size !== state.videos.length) {
      index = {
        byId: new Map(state.videos.map((video) => [video.id, video])),
        pages: new Map(),
        size: state.videos.length,
        sorted: [...state.videos].sort((a, b) => (a.id < b.id ? -1 : 1)),
      };
    }
    return index;
  };

  const listing = (url: URL) => {
    const type = url.searchParams.get('filter[videoType]');
    const gte = Date.parse(
      url.searchParams.get('filter[firstAvailableDate.gte]') ?? '',
    );
    const lt = Date.parse(
      url.searchParams.get('filter[firstAvailableDate.lt]') ?? '',
    );
    const size = Number(url.searchParams.get('page[size]') ?? 10);
    const page = Number(url.searchParams.get('page[number]') ?? 1);
    if (size > 20) {
      return error(400, 'invalid.parameter', 'page size must be > 1 and < 20');
    }
    if (page * size > PAGE_ROWS_CAP) {
      return error(400, 'invalid.parameter', 'page out of range');
    }
    const { pages, sorted } = catalogue();
    const key = `${type}|${gte}|${lt}`;
    let rows = pages.get(key);
    if (!rows) {
      rows = sorted.filter(
        (video) =>
          video.videoType === type &&
          video.firstAvailable >= gte &&
          video.firstAvailable < lt,
      );
      pages.set(key, rows);
    }
    const totalPages = Math.min(
      Math.ceil(rows.length / size),
      PAGE_ROWS_CAP / size,
    );
    const shown = rows.slice((page - 1) * size, page * size);
    return json({
      data: shown.map((video) => ({
        attributes: {},
        id: video.id,
        relationships: relationshipsOf(video, state.listingLinks === 'show'),
        type: 'video',
      })),
      meta: { totalPages },
    });
  };

  const naming = (url: URL) => {
    const ids = (url.searchParams.get('filter[id]') ?? '').split(',');
    const { byId } = catalogue();
    const videos = ids.flatMap((id) => {
      const video = byId.get(id);
      return video ? [video] : [];
    });
    const showIds = [
      ...new Set(videos.flatMap(({ showId }) => (showId ? [showId] : []))),
    ];
    return json({
      data: videos.map((video) => ({
        attributes: {
          episodeNumber: video.episodeNumber ?? undefined,
          name: video.name,
          seasonNumber: video.seasonNumber ?? undefined,
          videoType: video.videoType,
        },
        id: video.id,
        relationships: relationshipsOf(
          video,
          state.idRowsLinkShow,
          state.idRowsLinkSeason,
        ),
        type: 'video',
      })),
      included:
        state.includeShows &&
        state.idRowsLinkShow &&
        (url.searchParams.get('include') ?? '').split(',').includes('show')
          ? showIds.map((id) => ({
              attributes: { name: state.shows.get(id) },
              id,
              type: 'show',
            }))
          : [],
    });
  };

  const showSeasonsMap = () => {
    const map = new Map<string, Set<string>>();
    for (const id of state.shows.keys()) {
      map.set(id, new Set());
    }
    for (const video of catalogue().sorted) {
      if (!video.showId) {
        continue;
      }
      const set = map.get(video.showId) ?? new Set<string>();
      const season = seasonOf(video);
      if (season) {
        set.add(season);
      }
      map.set(video.showId, set);
    }
    return map;
  };

  const showRow = (id: string, seasons: ReadonlySet<string>) => ({
    attributes: {
      name: state.shows.get(id) ?? '',
      showType: state.miniseries.has(id) ? 'MINISERIES' : 'SERIES',
    },
    id,
    relationships: state.showsLinkSeasons
      ? {
          seasons: {
            data: [...seasons].map((season) => ({
              id: season,
              type: 'season',
            })),
          },
        }
      : {},
    type: 'show',
  });

  const shows = (url: URL) => {
    const byShow = showSeasonsMap();
    const showType = url.searchParams.get('filter[showType]');
    if (showType) {
      const size = Number(url.searchParams.get('page[size]') ?? 10);
      const page = Number(url.searchParams.get('page[number]') ?? 1);
      if (size > 20) {
        return error(
          400,
          'invalid.parameter',
          'page[size] must be >= 1 and <= 20',
        );
      }
      const allowed = new Set(showType.split(','));
      const matching = [...byShow.keys()]
        .sort()
        .filter((id) =>
          allowed.has(state.miniseries.has(id) ? 'MINISERIES' : 'SERIES'),
        );
      const totalPages = Math.min(
        Math.ceil(matching.length / size),
        PAGE_ROWS_CAP / size,
      );
      const slice = matching.slice((page - 1) * size, page * size);
      return json({
        data: slice.map((id) => showRow(id, byShow.get(id) ?? new Set())),
        meta: { totalPages },
      });
    }
    return json({
      data: (url.searchParams.get('filter[id]') ?? '')
        .split(',')
        .flatMap((id) =>
          state.shows.has(id) ? [showRow(id, byShow.get(id) ?? new Set())] : [],
        ),
    });
  };

  const watchRoute = (videoId: string) => {
    const video = catalogue().byId.get(videoId);
    if (!video) {
      return error(404, 'not.found', 'Not found');
    }
    const season = seasonOf(video);
    return json({
      data: { id: `route-${video.id}`, type: 'route' },
      included: [
        {
          attributes: {
            episodeNumber: video.episodeNumber ?? undefined,
            name: video.name,
            seasonNumber: video.seasonNumber ?? undefined,
            videoType: video.videoType,
          },
          id: video.id,
          relationships: {
            ...(season && { season: link(season, 'season') }),
            ...(video.showId && { show: link(video.showId, 'show') }),
          },
          type: 'video',
        },
        ...(video.showId
          ? [
              {
                attributes: { name: state.shows.get(video.showId) },
                id: video.showId,
                type: 'show',
              },
            ]
          : []),
      ],
    });
  };

  const markers = (url: URL, signedIn: boolean, market: string) => {
    const path = decodeURIComponent(
      url.pathname.replace('/markers/any/markers/v1/markers/', ''),
    );
    const ids = path.split(',').slice(0, MARKERS_READ);
    if (!signedIn || market !== state.homeMarket) {
      return json([]);
    }
    const { byId } = catalogue();
    const found = ids.flatMap((id) => {
      const marker = state.markers.get(id);
      const video = byId.get(id);
      return marker && video
        ? [{ cutId: 'cut', ...marker, id: `urn:hbo:${kindOf(video)}:${id}` }]
        : [];
    });
    if (found.length === 0) {
      return new Response(null, { status: 204 });
    }
    return json(ids.length === 1 ? found[0] : found);
  };

  /** JSON:API, as the research recorded it: items in `included`, joined by id */
  const continueWatching = () => {
    const videos = state.continueWatching.flatMap((id) => {
      const video = catalogue().byId.get(id);
      return video ? [video] : [];
    });
    const linked = state.continueWatchingShows;
    const showIds = linked
      ? [...new Set(videos.flatMap(({ showId }) => (showId ? [showId] : [])))]
      : [];
    return json({
      data: {
        attributes: { alias: 'my-stuff-page-rail-continue-watching' },
        id: 'collection-cw',
        meta: { itemsCurrentPage: 1, itemsPageSize: 100, itemsTotalPages: 1 },
        relationships: {
          items: {
            data: videos.map(({ id }) => ({
              id: `item-${id}`,
              type: 'collectionItem',
            })),
          },
        },
        type: 'collection',
      },
      included: [
        ...videos.map(({ id }) => ({
          id: `item-${id}`,
          links: { delete: `/cms/collections/collection-cw/items/item-${id}` },
          meta: { analytics: { contentId: id } },
          relationships: { video: { data: { id, type: 'video' } } },
          type: 'collectionItem',
        })),
        ...videos.map((video) => ({
          attributes: {
            name: video.name,
            videoType: video.videoType,
            viewingHistory: { viewed: false },
          },
          id: video.id,
          relationships:
            linked && video.showId
              ? { show: { data: { id: video.showId, type: 'show' } } }
              : {},
          type: 'video',
        })),
        ...showIds.map((id) => ({
          attributes: { name: state.shows.get(id) },
          id,
          type: 'show',
        })),
      ],
    });
  };

  const answerOf = async (url: URL, init: RequestInit): Promise<Response> => {
    const failure = state.failNext.findIndex(({ match }) => match(url));
    if (failure !== -1) {
      const [{ status, text }] = state.failNext.splice(failure, 1) as [
        (typeof state.failNext)[number],
      ];
      return new Response(text, { status });
    }
    const headers = new Headers(init.headers);
    const host = url.hostname;

    if (host === 'default.any-any.prd.api.hbomax.com') {
      if (url.pathname === '/v2_token') {
        const signedIn = (headers.get('cookie') ?? '').includes(
          `st=${SIGNED_IN_COOKIE}`,
        );
        return json({
          data: {
            attributes: { token: signedIn ? state.bearer : ANONYMOUS_BEARER },
          },
        });
      }
      if (
        url.pathname === '/session-context/headwaiter/v1/bootstrap' &&
        init.method === 'POST'
      ) {
        if (!bearerOf(headers)) {
          return error(400, 'invalid.token', 'Token is missing');
        }
        return json({
          routing: state.routing ?? {
            domain: 'api.hbomax.com',
            env: 'prd',
            homeMarket: state.homeMarket,
            tenant: 'beam',
          },
        });
      }
    }

    const bearer = bearerOf(headers);
    if (bearer !== state.bearer && bearer !== ANONYMOUS_BEARER) {
      return error(400, 'invalid.token', 'Token is invalid');
    }
    const signedIn = bearer === state.bearer;
    const market = /^(?:default|busy)\.(?:any|beam)-(\w+)\./.exec(host)?.[1];

    if (url.pathname === '/users/me' || url.pathname === '/users/me/profiles') {
      for (const name of [
        'x-disco-client',
        'x-disco-params',
        'x-device-info',
      ]) {
        if (!headers.get(name)) {
          return error(400, 'invalid.headers', `${name} is missing`);
        }
      }
      const sent = headers.get('x-wbd-session-state');
      const fresh = sent ? null : `state-${++state.issued}`;
      if (fresh) {
        state.states.add(fresh);
      }
      const stateHeader: HeadersInit = fresh
        ? { 'x-wbd-session-state': fresh }
        : {};
      if (url.pathname === '/users/me/profiles') {
        return json(
          {
            data: state.profiles.map(({ ageRestricted, id, name }) => ({
              attributes: { ageRestricted, profileName: name },
              id,
              type: 'profile',
            })),
          },
          200,
          stateHeader,
        );
      }
      return json(
        {
          data: {
            attributes: {
              anonymous: !signedIn,
              currentLocationTerritory: state.territory,
              ...(signedIn &&
                state.selectedProfileId && {
                  selectedProfileId: state.selectedProfileId,
                }),
            },
            id: 'user',
            type: 'user',
          },
        },
        200,
        stateHeader,
      );
    }

    if (url.pathname === '/content/shows') {
      return shows(url);
    }
    if (url.pathname.startsWith('/cms/routes/video/watch/')) {
      return watchRoute(url.pathname.replace('/cms/routes/video/watch/', ''));
    }
    if (
      url.pathname === '/cms/collections/my-stuff-page-rail-continue-watching'
    ) {
      return continueWatching();
    }
    if (url.pathname === '/content/videos') {
      return url.searchParams.has('filter[id]') ? naming(url) : listing(url);
    }

    if (url.pathname.startsWith('/markers/any/markers/v1/markers/')) {
      const sent = headers.get('x-wbd-session-state');
      if (!sent || !state.states.has(sent)) {
        return error(
          400,
          'invalid.request',
          'request is missing required request context',
        );
      }
      return markers(url, signedIn, market ?? '');
    }
    return error(404, 'not.found', 'Not found');
  };

  const fetch = async (
    input: string | URL | Request,
    init: RequestInit = {},
  ): Promise<Response> => {
    const url = new URL(String(input));
    state.calls.push(url);
    const answer = await answerOf(url, init);
    const renewal = state.renewals.get(url.pathname);
    if (!renewal) {
      return answer;
    }
    state.renewals.delete(url.pathname);
    if (renewal.bearer) {
      state.bearer = renewal.bearer;
    }
    const headers = new Headers(answer.headers);
    headers.append('set-cookie', renewal.line);
    return new Response(answer.body, { headers, status: answer.status });
  };

  return { fetch, state };
};

/** A cookie jar as the extension sends it */
export const hboJar = (value = SIGNED_IN_COOKIE) => [
  {
    domain: '.api.hbomax.com',
    expiresDate: null,
    httpOnly: true,
    name: 'st',
    path: '/',
    sameSite: null,
    secure: true,
    value,
  },
];
