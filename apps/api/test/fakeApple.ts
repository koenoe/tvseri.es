/**
 * Apple's TV app server as the reader's tests see it, built from the shapes
 * the research recorded (30 Nov 2026): the public page's bootstrap, the
 * signed-in check, the Recently Watched shelf, the bulk personalised flags
 * and a show's episodes. Tokens are made up. Signed out (no token, or the
 * wrong one), the data routes answer as Apple does: an empty shelf, no play
 * events, and only the settings and flags refusing.
 */

export const FAKE_DEVELOPER_TOKEN = 'fake-developer-token';
export const FAKE_UTSK = 'fake-utsk';
export const FAKE_MEMBER_TOKEN = 'fake-member-token';

export const APPLE_TV_PLUS_CHANNEL = 'tvs.sbd.4000';
export const IPLAYER_CHANNEL = 'tvs.sbd.10860';

export type FakePlayEvent = Readonly<{
  bundleId?: string;
  channelId?: string;
  isDone: boolean;
  occurredAt: number;
}>;

export type FakeEpisode = Readonly<{
  episodeNumber: number;
  id: string;
  isWatched: boolean;
  playEvent: FakePlayEvent | null;
  seasonNumber: number;
  showId: string;
  showTitle: string;
  title: string;
}>;

export type FakeFilm = Readonly<{
  id: string;
  isWatched: boolean;
  playEvent: FakePlayEvent | null;
  title: string;
}>;

/** A shelf slot: an episode or film id, or one the server filters out */
export type FakeSlot = string | null;

export type FakeApple = {
  /** Paths answering 503 (`settings`, `shelf`, `flags`, `episodes`, `page`) */
  down: Set<string>;
  /** Paths answering this status instead, as an edge in front of them would */
  refused: Map<string, number>;
  episodes: Map<string, FakeEpisode>;
  films: Map<string, FakeFilm>;
  /** Overrides for an answer's body, by route */
  bodies: Map<string, unknown>;
  /** The page's script, when not the usual one */
  page: string | null;
  /**
   * A `Set-Cookie` line a route's next answer carries, once; with `token`,
   * Apple takes only that token from then on
   */
  renewals: Map<string, Readonly<{ line: string; token?: string }>>;
  /** Every request's URL and headers, in order */
  requests: Array<Readonly<{ headers: Headers; url: URL }>>;
  /** The shelf's slots, newest first; 20 to a page */
  shelf: FakeSlot[];
  token: string;
};

export const fakeApple = (): FakeApple => ({
  bodies: new Map(),
  down: new Set(),
  episodes: new Map(),
  films: new Map(),
  page: null,
  refused: new Map(),
  renewals: new Map(),
  requests: [],
  shelf: [],
  token: FAKE_MEMBER_TOKEN,
});

const SLOTS_PER_PAGE = 20;

const PARAMS = {
  caller: 'web',
  locale: 'en-GB',
  pfm: 'web',
  sf: '143444',
  utscf: 'fake-utscf',
  v: '102',
};

export const pageWith = (data: unknown) =>
  `<!doctype html><html><head></head><body><script type="application/json" id="serialized-server-data">${JSON.stringify(data)}</script></body></html>`;

const PAGE_DATA = {
  data: [
    {
      data: {
        configuration: {
          applicationProps: {
            requiredParamsMap: {
              Default: { ...PARAMS, utsk: FAKE_UTSK },
              Empty: {},
              WithoutUtsk: PARAMS,
            },
          },
        },
        configureParams: { developerToken: FAKE_DEVELOPER_TOKEN },
      },
      intent: { $kind: 'UtsConfigureIntent' },
    },
  ],
};

const shelfItem = (apple: FakeApple, id: string) => {
  const episode = apple.episodes.get(id);
  if (episode) {
    return {
      episodeNumber: episode.episodeNumber,
      id,
      releaseDate: 0,
      seasonNumber: episode.seasonNumber,
      showId: episode.showId,
      showTitle: episode.showTitle,
      title: episode.title,
      type: 'Episode',
    };
  }
  const film = apple.films.get(id);
  return { id, releaseDate: 0, title: film?.title ?? id, type: 'Movie' };
};

const shelfAnswer = (apple: FakeApple, url: URL, signedIn: boolean) => {
  const offset = Number(url.searchParams.get('nextToken') ?? 0);
  const shelf = {
    cachingPolicy: { maxAge: 0, type: 'RefreshWithEvent' },
    displayType: 'playHistory',
    header: { title: 'Recently Watched' },
    id: 'uts.col.PlayHistory',
  };
  const slots = signedIn
    ? apple.shelf.slice(offset, offset + SLOTS_PER_PAGE)
    : [];
  if (slots.length === 0) {
    // Past the end, and signed out: a shelf without items
    return { data: { shelf } };
  }
  const next = offset + SLOTS_PER_PAGE;
  return {
    data: {
      shelf: {
        ...shelf,
        items: slots.flatMap((id) => (id ? [shelfItem(apple, id)] : [])),
        nextToken: next < apple.shelf.length ? String(next) : null,
      },
    },
  };
};

const flagsAnswer = (apple: FakeApple, url: URL) => {
  const ids = (url.searchParams.get('ids') ?? '').split(',');
  const flags: Record<string, unknown> = {};
  for (const id of ids) {
    const item = apple.episodes.get(id) ?? apple.films.get(id);
    if (item) {
      flags[id] = {
        inUpNext: false,
        isWatched: item.isWatched,
        ...(item.playEvent && { lastPlayEvent: item.playEvent }),
      };
    }
  }
  return { data: { contentsPersonalizedFlags: flags } };
};

const episodesAnswer = (
  apple: FakeApple,
  showId: string,
  url: URL,
  signedIn: boolean,
) => {
  const [from = '0', count = '11'] = (
    url.searchParams.get('nextToken') ?? '0:11'
  ).split(':');
  const all = [...apple.episodes.values()].filter(
    (episode) => episode.showId === showId,
  );
  const listed = all.slice(Number(from), Number(from) + Number(count));
  const episodesPlayables: Record<string, unknown> = {};
  const playables: Record<string, unknown> = {};
  const info: Record<string, unknown> = {};
  for (const episode of listed) {
    const playableId = `tvs.sbd.4000:${episode.id}`;
    episodesPlayables[episode.id] = [{ playableId }];
    playables[playableId] = {
      channelId: APPLE_TV_PLUS_CHANNEL,
      ...(signedIn &&
        episode.playEvent && {
          playEvent: { ...episode.playEvent, mediaLengthInSeconds: 3000 },
        }),
    };
    info[episode.id] = { isWatched: signedIn && episode.isWatched };
  }
  return {
    data: {
      episodes: listed.map((episode) => ({
        episodeNumber: episode.episodeNumber,
        id: episode.id,
        seasonNumber: episode.seasonNumber,
        showId,
        showTitle: episode.showTitle,
        title: episode.title,
        type: 'Episode',
      })),
      episodesContentPersonalizedInfo: info,
      episodesPlayables,
      playables,
      totalEpisodeCount: all.length,
    },
  };
};

const routeOf = (url: URL): string | null => {
  const path = url.pathname;
  if (url.hostname === 'tv.apple.com') {
    return path === '/gb' ? 'page' : null;
  }
  if (path === '/uts/v3/user/settings') {
    return 'settings';
  }
  if (path === '/uts/v3/shelves/uts.col.PlayHistory') {
    return 'shelf';
  }
  if (path === '/uts/v3/contents/personalized-flags') {
    return 'flags';
  }
  return /^\/uts\/v3\/shows\/[^/]+\/episodes$/.test(path) ? 'episodes' : null;
};

/** A UTS route's own answer, signed in or not */
const utsAnswer = (
  apple: FakeApple,
  route: string,
  url: URL,
  headers: Headers,
): Response => {
  const params =
    route === 'settings'
      ? url.searchParams.get('utsk') === null
      : url.searchParams.get('utsk') === FAKE_UTSK;
  if (!params) {
    return new Response(null, { status: 400 });
  }
  const signedIn =
    headers.get('authorization') === `Bearer ${FAKE_DEVELOPER_TOKEN}` &&
    headers.get('media-user-token') === apple.token;
  if (route === 'settings') {
    return signedIn
      ? Response.json({ data: { activeUser: true } })
      : new Response(null, { status: 401 });
  }
  if (route === 'flags') {
    return signedIn
      ? Response.json(flagsAnswer(apple, url))
      : new Response(null, { status: 400 });
  }
  if (route === 'shelf') {
    return Response.json(shelfAnswer(apple, url, signedIn));
  }
  const showId = url.pathname.split('/')[4] ?? '';
  return Response.json(episodesAnswer(apple, showId, url, signedIn));
};

/** `fetch` for `vi.stubGlobal` */
export const fakeFetch =
  (apple: FakeApple) =>
  async (input: string | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    apple.requests.push({ headers, url });
    const route = routeOf(url);
    if (route === null) {
      return new Response(null, { status: 404 });
    }
    if (apple.down.has(route)) {
      return new Response(null, { status: 503 });
    }
    const refused = apple.refused.get(route);
    if (refused) {
      return new Response('<html>Forbidden</html>', { status: refused });
    }
    if (route === 'page') {
      return new Response(apple.page ?? pageWith(PAGE_DATA), {
        headers: { 'content-type': 'text/html' },
      });
    }
    const override = apple.bodies.get(route);
    if (override !== undefined) {
      return Response.json(override);
    }
    if (url.hostname !== 'uts-api.itunes.apple.com') {
      return new Response(null, { status: 404 });
    }
    const answer = utsAnswer(apple, route, url, headers);
    const renewal = apple.renewals.get(route);
    if (!renewal) {
      return answer;
    }
    apple.renewals.delete(route);
    if (renewal.token) {
      apple.token = renewal.token;
    }
    const renewed = new Headers(answer.headers);
    renewed.append('set-cookie', renewal.line);
    return new Response(answer.body, {
      headers: renewed,
      status: answer.status,
    });
  };

/** Builders for a test's history */
export const episodeOf = (
  id: string,
  show: Readonly<{ id: string; title: string }>,
  seasonNumber: number,
  episodeNumber: number,
  playEvent: FakePlayEvent | null,
  isWatched = playEvent?.isDone ?? false,
): FakeEpisode => ({
  episodeNumber,
  id,
  isWatched,
  playEvent,
  seasonNumber,
  showId: show.id,
  showTitle: show.title,
  title: `Episode ${episodeNumber}`,
});

export const played = (
  occurredAt: number,
  over: Partial<FakePlayEvent> = {},
): FakePlayEvent => ({
  bundleId: 'com.apple.quad',
  channelId: APPLE_TV_PLUS_CHANNEL,
  isDone: true,
  occurredAt,
  ...over,
});

export const addEpisodes = (
  apple: FakeApple,
  episodes: ReadonlyArray<FakeEpisode>,
) => {
  for (const episode of episodes) {
    apple.episodes.set(episode.id, episode);
  }
};
