/**
 * Paramount+'s web endpoints as the research verified them (30 Nov 2026), in
 * memory, on www.paramountplus.com with the session cookies:
 * - `/user-profile/xhr/user/`: the active profile; signed out, `success`
 *   with no profiles and no `activeProfile`
 * - the show and film listings (`browse-all`, `movies-all`): a loadmore call
 *   for the token, then pages of `configItems` with `total`
 * - a show's episode list, 50 a page, with numbers as strings
 * - app-shell's `showHome(slug, userId) { show { episodeResumeTimes } }`:
 *   an unknown slug answers null; without the member's user id, nothing
 * - the Cast receiver's `streamHistory(contentId)`: a play's
 *   `hasWatched`/`timestamp`; never played `false`/0; signed out nulls
 * Ids, slugs and cookies are made up.
 */

export type FakeEpisode = Readonly<{
  /** '' when the list gives none */
  episode: string;
  id: string;
  runtime: number;
  season: string;
  title: string;
}>;

export type FakeShow = Readonly<{
  episodes: FakeEpisode[];
  slug: string;
  title: string;
}>;

/** A video's record: where the last play stopped, and when it ended */
export type FakeRecord = Readonly<{ resumeTime: number; timestamp: number }>;

const SESSION_VALUE = 'fake-session';
export const MEMBER_ID = 41_000_001;

export type FakeParamount = ReturnType<typeof fakeParamount>;

const json = (body: unknown, status = 200, headers?: HeadersInit) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json', ...headers },
    status,
  });

/** PerimeterX's block for an XHR, as its docs show it */
export const PX_BLOCK = JSON.stringify({
  appId: 'PXfake',
  blockScript: '/fake/captcha.js',
  jsClientSrc: '/fake/init.js',
  uuid: 'fake-uuid',
});

type Failure = Readonly<{
  match: (url: URL) => boolean;
  status: number;
  text: string;
  headers?: HeadersInit;
}>;

const LIST_PAGE_CAP = 48;
const SHOW_ALIAS_CAP = 20;

export const fakeParamount = () => {
  const state = {
    calls: [] as URL[],
    /** The next answers to a matching request, before anything else */
    failNext: [] as Failure[],
    films: [] as string[],
    /** Changes the answers' shape: the next GraphQL answers carry `errors` */
    graphErrors: { receiver: false, shows: false },
    locale: 'en-gb',
    profile: {
      name: 'Alex',
      profileType: 'ADULT' as string | undefined,
      userId: MEMBER_ID,
    },
    /** Per profile user id, by content id */
    records: new Map<number, Map<string, FakeRecord>>(),
    /** Answers a cookie the session sets on the profile call */
    renewProfile: null as string | null,
    session: SESSION_VALUE,
    shows: [] as FakeShow[],
    /** False: the profile still answers, the listings as they do signed out */
    subscribed: true,
    /** Episodes with records the show's list leaves out (a clip, a withdrawn one) */
    unlisted: new Set<string>(),
    /** Shows whose episode list leaves out `series_title` (the catalogue still names them) */
    untitledLists: new Set<string>(),
  };

  const recordsOf = (userId: number) => {
    const known = state.records.get(userId) ?? new Map<string, FakeRecord>();
    state.records.set(userId, known);
    return known;
  };

  const signedIn = (headers: Headers) =>
    (headers.get('cookie') ?? '').includes(`CBS_COM=${state.session}`);

  const listing = (kind: 'films' | 'shows') =>
    kind === 'shows'
      ? state.shows.map(({ slug, title }) => ({
          href: `/shows/${slug}/`,
          isMovie: false,
          label: title,
        }))
      : state.films.map((id) => ({
          content_id: '',
          href: `/movies/video/${id}/`,
          isMovie: true,
        }));

  const showHome = (body: string) => {
    const { query, variables } = JSON.parse(body) as {
      query: string;
      variables: Record<string, string>;
    };
    if (state.graphErrors.shows) {
      return json({
        data: null,
        errors: [{ message: 'An internal error occurred' }],
      });
    }
    const userId = Number(variables.userId);
    const matches = [
      ...query.matchAll(/(\w+): showHome\(slug: \$(\w+), userId: \$userId\)/g),
    ];
    if (matches.length > SHOW_ALIAS_CAP) {
      return json(
        {
          errors: [
            {
              extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
              locations: [{ column: -1, line: -1 }],
              message: 'An internal error occurred',
            },
          ],
        },
        400,
      );
    }
    const data: Record<string, unknown> = {};
    for (const [, alias, variable] of matches) {
      const show = state.shows.find(
        ({ slug }) => slug === variables[variable as string],
      );
      const records = recordsOf(userId);
      data[alias as string] = show
        ? {
            show: {
              episodeResumeTimes: show.episodes
                .filter(({ id }) => records.has(id))
                .map(({ id }) => ({
                  contentId: id,
                  resumeTime: records.get(id)?.resumeTime ?? 0,
                })),
            },
          }
        : null;
    }
    return json({ data });
  };

  const streamHistory = (body: string, headers: Headers) => {
    const { query } = JSON.parse(body) as { query: string };
    if (state.graphErrors.receiver) {
      return json({
        data: null,
        errors: [{ message: 'Cannot query field "streamHistory"' }],
      });
    }
    const records = recordsOf(state.profile.userId);
    const data: Record<string, unknown> = {};
    for (const [, alias, id] of query.matchAll(
      /(\w+): streamHistory\(contentId: "([^"]+)"\) \{ hasWatched timestamp \}/g,
    )) {
      const record = records.get(id as string);
      data[alias as string] = !signedIn(headers)
        ? { hasWatched: null, timestamp: null }
        : record
          ? { hasWatched: true, timestamp: record.timestamp }
          : { hasWatched: false, timestamp: 0 };
    }
    return json({ data });
  };

  const answerOf = async (url: URL, init: RequestInit): Promise<Response> => {
    const failure = state.failNext.findIndex(({ match }) => match(url));
    if (failure !== -1) {
      const [{ headers, status, text }] = state.failNext.splice(failure, 1) as [
        Failure,
      ];
      return new Response(text, { headers, status });
    }
    const headers = new Headers(init.headers);
    const path = url.pathname;
    if (path === '/user-profile/xhr/user/') {
      if (!signedIn(headers)) {
        return json({
          parentalControlSettings: {},
          profiles: [],
          success: true,
        });
      }
      const { name, profileType, userId } = state.profile;
      const profile = {
        id: userId + 7,
        isMasterProfile: true,
        locale: state.locale,
        name,
        ...(profileType && { profileType }),
        userId,
      };
      const answer = json({
        activeProfile: profile,
        profiles: [profile],
        success: true,
      });
      if (state.renewProfile) {
        answer.headers.append(
          'set-cookie',
          `CBS_COM=${state.renewProfile}; Path=/; Secure`,
        );
        state.session = state.renewProfile;
        state.renewProfile = null;
      }
      return answer;
    }
    if (
      (!signedIn(headers) || !state.subscribed) &&
      path.startsWith('/carousels/')
    ) {
      // Signed out or not subscribed, the listings go to the region's own path
      return new Response(null, {
        headers: { location: `/gb${path.replace('/carousels', '')}` },
        status: 302,
      });
    }
    const loadmore =
      /^\/carousels\/collections\/(browse-all|movies-all)\/loadmore\/xhr\/start\/0\/$/.exec(
        path,
      );
    if (loadmore) {
      const kind = loadmore[1] === 'browse-all' ? 'shows' : 'films';
      return json([{ model: 'showMovieHybrid', token: `token~${kind}` }]);
    }
    const items =
      /^\/carousels\/collections\/configItems\/rg\/([^/]+)\/offset\/(\d+)\/limit\/(\d+)\/$/.exec(
        path,
      );
    if (items) {
      const kind = decodeURIComponent(items[1] as string).split('~')[1];
      if (kind !== 'shows' && kind !== 'films') {
        return new Response('', { status: 404 });
      }
      const all = listing(kind);
      const offset = Number(items[2]);
      const limit = Math.min(Number(items[3]), LIST_PAGE_CAP);
      return json({
        result: { data: all.slice(offset, offset + limit), total: all.length },
        success: true,
      });
    }
    const episodes =
      /^\/shows\/([^/]+)\/xhr\/episodes\/page\/(\d+)\/size\/(\d+)\/xs\/0\/season\/0\/$/.exec(
        path,
      );
    if (episodes) {
      const show = state.shows.find(({ slug }) => slug === episodes[1]);
      if (!show) {
        return new Response('<html>Not found</html>', { status: 404 });
      }
      const size = Number(episodes[3]);
      const page = Number(episodes[2]);
      return json({
        result: {
          data: show.episodes
            .filter(({ id }) => !state.unlisted.has(id))
            .slice(page * size, (page + 1) * size)
            .map(({ episode, id, runtime, season, title }) => ({
              content_id: id,
              duration_raw: runtime,
              episode_number: episode,
              episode_title: title,
              medTime: 0,
              season_number: season,
              ...(!state.untitledLists.has(show.slug) && {
                series_title: show.title,
              }),
            })),
          total: show.episodes.filter(({ id }) => !state.unlisted.has(id))
            .length,
        },
        success: true,
      });
    }
    if (init.method === 'POST' && path === '/api/tn/app-shell/graphql/') {
      return showHome(String(init.body));
    }
    if (
      init.method === 'POST' &&
      path === '/api/tn/chromecast-receiver/graphql/'
    ) {
      return streamHistory(String(init.body), headers);
    }
    return new Response('<html>Not found</html>', { status: 404 });
  };

  const fetch = async (
    input: string | URL | Request,
    init: RequestInit = {},
  ): Promise<Response> => {
    const url = new URL(String(input));
    state.calls.push(url);
    if (url.hostname !== 'www.paramountplus.com') {
      return new Response('', { status: 404 });
    }
    return answerOf(url, init);
  };

  /** A show of `count` episodes in one season, runtime 45 minutes */
  const addShow = (slug: string, title: string, count: number): FakeShow => {
    const show: FakeShow = {
      episodes: Array.from({ length: count }, (_, at) => ({
        episode: String(at + 1),
        id: `${slug}-e${at + 1}`,
        runtime: 2700,
        season: '1',
        title: `${title} ${at + 1}`,
      })),
      slug,
      title,
    };
    state.shows.push(show);
    return show;
  };

  /** A play by the active profile */
  const play = (id: string, resumeTime: number, timestamp: number) => {
    recordsOf(state.profile.userId).set(id, { resumeTime, timestamp });
  };

  return { addShow, fetch, play, state };
};

/** A cookie jar as the extension sends it: host-only on www */
export const paramountJar = (session = SESSION_VALUE, locale = 'en-gb') =>
  [
    ['CBS_COM', session],
    ['PP_LOCALE', locale],
    ['CBS_ST', 'fake-state'],
  ].map(([name, value]) => ({
    domain: 'www.paramountplus.com',
    expiresDate: null,
    httpOnly: name === 'PP_LOCALE',
    name: name as string,
    path: '/',
    sameSite: null,
    secure: true,
    value: value as string,
  }));
