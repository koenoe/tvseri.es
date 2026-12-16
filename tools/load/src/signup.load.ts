/**
 * A viral burst of sign-ups: N new members each go welcome → Home →
 * profile, by the web's real call pattern, through a model of the web on
 * Vercel (`web.ts`: its CDN, its function runs, `use cache`) in front of
 * the API rig (CloudFront model, simulated Lambdas, synthetic TMDB).
 *
 *   LOAD_SCENARIO=signup LOAD_JOURNEY=after pnpm --filter @tvseri.es/load-rig load
 *   LOAD_JOURNEY=before|after|main  LOAD_USERS=60  LOAD_BURST_SECONDS=20
 *
 * Journeys (the web's calls, from its loaders and routes):
 * - `main`: no welcome. Home with its Finish setting up row, then the profile
 *   with the Finish setting up card (uncached region services, top rated).
 * - `before`: the welcome as it was (private suggestions, top and card
 *   routes: each reads /me; seasons read per tile on search and the
 *   services tab; up to 12 services x 2 discover pages).
 * - `after`: public, CDN-kept suggestions, search and cards keyed by
 *   region + services, a thin private states read, 6 services x 2 pages.
 * Each welcome journey: the page; services picked (0-3, popular ones
 * likelier), today's top again; the watching grid (2 pages, 6 cards); the
 * watched grid (top rated, the services' tab, one search typed in two
 * goes, 6 cards); then Home and the profile. Writes (saving services,
 * marks) are left out: the same in every journey.
 *
 * Three waves of N: `cold` on empty caches; `warm`, new members on what
 * the first left (cards and searches of their own still miss); `repeat`,
 * the warm wave's choices again as new accounts (the floor). Output: one
 * JSON line per wave, per new member. Any 5xx or throttle fails the run.
 */
import { isoWeekOf, sleep } from '@tvseri.es/utils';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { db } from '../../../apps/api/test/db';
import {
  callsPerSecond,
  requestedUrls,
  resetHttp,
  resetRequests,
  setUpstreamConditions,
  type UpstreamConditions,
} from '../../../apps/api/test/fakeHttp';
import { seedUser } from '../../../apps/api/test/seed';
import { createCdn } from './cdn';
import { createFleet } from './fleet';
import { createRandom } from './mix';
import { env, writeReport } from './report';
import { installSyntheticUpstream, PROVIDER_IDS, SHOW_COUNT } from './upstream';
import { createWeb, type Read, type WebRequest } from './web';

const RUN = (process.env.LOAD_SCENARIO ?? '').split(',').includes('signup');
const JOURNEY = process.env.LOAD_JOURNEY ?? 'after';
const USERS = env('LOAD_USERS', 60);
const BURST_SECONDS = env('LOAD_BURST_SECONDS', 20);
// Lambda scales out in a burst: enough instances that none is throttled
const INSTANCES = env('LOAD_INSTANCES', 300);
const START = Date.parse('2026-11-13T23:20:00Z');
const TMDB = 'api.themoviedb.org';

const HOUR = 3_600_000;
const SHORT = 24 * HOUR;
const MEDIUM = 7 * 24 * HOUR;

/** TMDB's typical 120-250 ms */
const UPSTREAM: UpstreamConditions = {
  latencyMs: () => 120 + Math.random() * 130,
};

type Member = Readonly<{
  id: string;
  region: string;
  services: ReadonlyArray<number>;
  /** Which tiles' cards they open: indexes into the grid they see */
  picks: ReadonlyArray<number>;
  search: string;
}>;

const WORDS = [
  'breaking',
  'the bear',
  'severance',
  'office',
  'succession',
  'friends',
  'dark',
  'fargo',
  'lost',
  'house',
  'shogun',
  'slow horses',
];

/** A skewed pick in [0, size): the first ones likelier */
const skewed = (random: () => number, size: number, spread: number) =>
  Math.min(size - 1, Math.floor(-Math.log(1 - random()) * spread));

const createMember = (random: () => number, index: number): Member => {
  const roll = random();
  const count = roll < 0.2 ? 0 : roll < 0.55 ? 1 : roll < 0.85 ? 2 : 3;
  const services = new Set<number>();
  while (services.size < count) {
    // the region's first services are the ones most members pick
    services.add(PROVIDER_IDS[skewed(random, 8, 2)] ?? 8);
  }
  return {
    id: `01JLOADNEW${String(index).padStart(16, '0')}`,
    // a card is opened from the first rows more often than from the last
    picks: Array.from({ length: 12 }, () => skewed(random, 24, 6)),
    region: random() < 0.7 ? 'GB' : 'US',
    search: WORDS[skewed(random, WORDS.length, 3)] ?? 'dark',
    services: [...services].sort((a, b) => a - b),
  };
};

/** A stable spread of series ids for a seed: what a list shows */
const idsOf = (seed: string, count: number) => {
  let hash = 7;
  for (const char of seed)
    hash = Math.imul(hash ^ char.charCodeAt(0), 2654435761);
  return Array.from(
    { length: count },
    (_, index) => 1 + (Math.abs(Math.imul(hash + index, 40503)) % SHOW_COUNT),
  );
};

/** Trending and popular: the same head for everyone */
const HOT_IDS = Array.from({ length: 40 }, (_, index) => index + 1);
/** The all-time favourites (the MDBList list the API reads) */
const TOP_RATED_IDS = Array.from({ length: 20 }, (_, index) => 1 + index * 7);

/** The watching grid a member sees: their services' catalogues, then the hot head */
const watchingTiles = (member: Member) => [
  ...member.services.flatMap((provider) =>
    idsOf(`popular:${provider}:${member.region}`, 12),
  ),
  ...HOT_IDS,
];

/** The watched step's tiles: all-time favourites, then their services' best rated */
const watchedTiles = (member: Member) => [
  ...TOP_RATED_IDS,
  ...member.services.flatMap((provider) =>
    idsOf(`rated:${provider}:${member.region}`, 12),
  ),
];

const cardsOf = (member: Member) => {
  const watching = watchingTiles(member);
  const watched = watchedTiles(member);
  return member.picks.map((pick, index) =>
    index < 6
      ? (watching[pick % watching.length] ?? 1)
      : (watched[pick % watched.length] ?? 1),
  );
};

// --- the loaders' reads, as the web's code asks them ---

const cachedRead = (key: string, path: string, lifeMs: number): Read => ({
  cache: { key, lifeMs },
  path,
});
const me = (member: Member, path: string): Read => ({ as: member.id, path });

const regionProviders = (region: string) =>
  cachedRead(
    `regionProviders:${region}`,
    `/discover/watch-providers?include_colors=true&region=${region}`,
    MEDIUM,
  );
const trending = cachedRead('trending', '/collection/trending', SHORT);
const topRated = cachedRead('topRated', '/collection/top-rated', SHORT);
const topPicks = cachedRead(
  'topPicksPool',
  '/collection/most-popular-this-month',
  SHORT,
);
/** The welcome's own copy of popular-this-month, before it shared Home's */
const welcomePopular = cachedRead(
  'welcomePopular',
  '/collection/most-popular-this-month',
  MEDIUM,
);
const series = (id: number) =>
  cachedRead(`series:${id}`, `/series/${id}?include_images=true`, SHORT);
const cardReads = (id: number, region: string): ReadonlyArray<Read> => [
  series(id),
  cachedRead(`rating:${id}`, `/series/${id}/rating`, SHORT),
  cachedRead(
    `contentRating:${id}:${region}`,
    `/series/${id}/content-rating?region=${region}`,
    MEDIUM,
  ),
  cachedRead(
    `watchProviders:${id}:${region}`,
    `/series/${id}/watch-providers?region=${region}`,
    SHORT,
  ),
];

type Order = 'popular' | 'rated';

/** A service's catalogue page; `canonical` is discover's own key order */
const discoverPage = (
  provider: number,
  region: string,
  page: number,
  order: Order,
  canonical: boolean,
): Read => {
  const filters =
    order === 'rated'
      ? `sort_by=vote_average.desc&vote_count.gte=500&watch_region=${region}&with_watch_providers=${provider}`
      : canonical
        ? `vote_count.gte=100&watch_region=${region}&with_watch_providers=${provider}&without_genres=10763%2C10764%2C10766%2C10767`
        : `vote_count.gte=100&without_genres=10763%2C10764%2C10766%2C10767&watch_region=${region}&with_watch_providers=${provider}`;
  const path = canonical
    ? `/discover?${filters}${page > 1 ? `&page=${page}` : ''}`
    : `/discover?${page > 1 ? `page=${page}&` : ''}${filters}`;
  return cachedRead(
    `servicePage:${provider}:${region}:${page}:${order}`,
    path,
    MEDIUM,
  );
};

const catalogue = (
  services: ReadonlyArray<number>,
  region: string,
  order: Order,
  cap: number,
  pages: number,
  canonical: boolean,
) =>
  services
    .slice(0, cap)
    .flatMap((provider) =>
      Array.from({ length: pages }, (_, index) =>
        discoverPage(provider, region, index + 1, order, canonical),
      ),
    );

/** A page's ids for the states read: DynamoDB only, so which ones matters little */
const tileIds = (seed: number) =>
  Array.from({ length: 12 }, (_, index) => 1 + ((seed * 31 + index * 7) % 400));
const states = (member: Member, seed: number) =>
  me(member, `/me/series-states?ids=${tileIds(seed).join(',')}`);

/** The tab's library, read once by the welcome (`useLoadLibraryIds`) */
const libraryIds = (member: Member): WebRequest => ({
  kind: 'library',
  reads: [me(member, '/me/library-ids')],
  url: '/api/me/library-ids',
});

// --- the journeys ---

const today = () => {
  const date = new Date().toISOString().slice(0, 10);
  return { date, week: isoWeekOf(date) };
};

/** Home's shared reads (`homeSources`), each its own `use cache` loader */
const homeShared = (): ReadonlyArray<Read> => {
  const { date, week } = today();
  return [
    trending,
    cachedRead(`feature:${date}`, `/home/feature?date=${date}`, SHORT),
    cachedRead(`toy:${date}`, `/home/toy?date=${date}`, SHORT),
    cachedRead(
      `newThisWeek:${date}`,
      `/home/new-this-week?date=${date}`,
      SHORT,
    ),
    cachedRead('premieres', '/premieres', SHORT),
    cachedRead(`hiddenGems:${week}`, `/home/hidden-gems?week=${week}`, SHORT),
    cachedRead(`goDeeper:${date}`, `/discover/go-deeper?date=${date}`, SHORT),
    cachedRead('duration', '/duration', MEDIUM),
    topPicks,
  ];
};

const homeAndProfile = (
  member: Member,
  setupPath: string,
): ReadonlyArray<ReadonlyArray<WebRequest>> => {
  const { date } = today();
  return [
    [
      {
        kind: 'home',
        reads: [
          ...homeShared(),
          me(member, '/me'),
          me(member, '/me/overview?view=up-next'),
          me(member, `/me/home/because-you-watched?date=${date}`),
          me(member, `/me/home/if-you-liked?date=${date}`),
          me(member, '/me/home/more-genre'),
          me(member, setupPath),
        ],
        url: '/',
      },
    ],
    [
      {
        kind: 'profile',
        reads: [
          me(member, '/me'),
          me(member, '/me/overview'),
          me(member, setupPath),
        ],
        url: `/u/${member.id}`,
      },
    ],
  ];
};

const mainJourney = (member: Member) => {
  const [home = [], profile = []] = homeAndProfile(member, '/me/get-started');
  return [
    home,
    [
      ...profile.map((request) => ({
        ...request,
        reads: [
          ...request.reads,
          // the welcome's choices: region services uncached
          { path: `/discover/watch-providers?region=${member.region}` },
          topRated,
        ],
      })),
    ],
  ];
};

const beforeJourney = (member: Member) => {
  const { region, services } = member;
  const hot = [trending, welcomePopular];
  /** A private route: each run reads /me first (`welcomeViewer`) */
  const viewerRun = (
    kind: string,
    url: string,
    reads: ReadonlyArray<Read>,
  ) => ({
    kind,
    reads: [me(member, '/me'), ...reads],
    url,
  });
  const grid = (list: string, page: number, reads: ReadonlyArray<Read>) =>
    viewerRun(
      `grid-${list}`,
      `/api/me/welcome/suggestions?list=${list}&page=${page}`,
      [...reads, states(member, page + list.length)],
    );
  const card = (id: number) =>
    viewerRun('card', `/api/me/welcome/series/${id}`, cardReads(id, region));
  const watching = [
    ...catalogue(services, region, 'popular', 12, 2, false),
    ...hot,
  ];
  // the watched step read each result's seasons (TMDB answers 20 a page)
  const search = (q: string) =>
    viewerRun('search', `/api/me/welcome/suggestions?q=${q}`, [
      { path: `/search?q=${encodeURIComponent(q)}` },
      ...idsOf(`search:${q}`, 20).map(series),
      states(member, q.length),
    ]);
  const steps: ReadonlyArray<ReadonlyArray<WebRequest>> = [
    [
      viewerRun('welcome', '/welcome', [
        me(member, '/me/setup'),
        regionProviders(region),
        ...hot,
      ]),
      libraryIds(member),
    ],
    [
      viewerRun('top', '/api/me/welcome/top', [
        ...hot,
        ...catalogue(services, region, 'popular', 12, 1, false),
      ]),
    ],
    [grid('watching', 1, watching)],
    cardsOf(member).slice(0, 6).map(card),
    [grid('watching', 2, watching)],
    [
      grid('top-rated', 1, [topRated]),
      ...(services.length > 0
        ? [
            grid('on-your-services', 1, [
              ...catalogue(services, region, 'rated', 12, 2, false),
              // the page's seasons, a series read per tile
              ...watchedTiles(member).slice(20, 32).map(series),
            ]),
          ]
        : []),
    ],
    [search(member.search.slice(0, 3))],
    [search(member.search)],
    cardsOf(member).slice(6).map(card),
    ...homeAndProfile(member, '/me/setup'),
  ];
  return steps;
};

const afterJourney = (member: Member) => {
  const { region, services } = member;
  const scope = `region=${region}${services.length ? `&services=${services.join('%2C')}` : ''}`;
  const hot = [trending, topPicks];
  const watching = [
    ...(services.length ? [regionProviders(region)] : []),
    ...catalogue(services, region, 'popular', 6, 2, true),
    ...hot,
  ];
  const publicGrid = (
    list: string,
    page: number,
    reads: ReadonlyArray<Read>,
  ) => ({
    kind: `grid-${list}`,
    publicLifeMs: SHORT,
    reads,
    url: `/api/welcome/suggestions?list=${list}${page > 1 ? `&page=${page}` : ''}&${scope}`,
  });
  const card = (id: number): WebRequest => ({
    kind: 'card',
    publicLifeMs: SHORT,
    reads: [regionProviders(region), ...cardReads(id, region)],
    url: `/api/welcome/series/${id}?${scope}`,
  });
  const search = (q: string): ReadonlyArray<WebRequest> => [
    {
      kind: 'search',
      publicLifeMs: SHORT,
      reads: [{ path: `/search?q=${encodeURIComponent(q)}` }],
      url: `/api/welcome/suggestions?q=${encodeURIComponent(q)}&region=${region}`,
    },
  ];
  const steps: ReadonlyArray<ReadonlyArray<WebRequest>> = [
    [
      {
        kind: 'welcome',
        reads: [
          me(member, '/me'),
          me(member, '/me/setup'),
          regionProviders(region),
          ...hot,
        ],
        url: '/welcome',
      },
      libraryIds(member),
    ],
    // rescope: the watching grid's first page brings today's top. No
    // states reads: a new member's library is empty (`trackedIds`)
    [publicGrid('watching', 1, watching)],
    cardsOf(member).slice(0, 6).map(card),
    [publicGrid('watching', 2, watching)],
    [
      publicGrid('top-rated', 1, [topRated]),
      ...(services.length > 0
        ? [
            publicGrid('on-your-services', 1, [
              regionProviders(region),
              ...catalogue(services, region, 'rated', 6, 2, true),
            ]),
          ]
        : []),
    ],
    search(member.search.slice(0, 3)),
    search(member.search),
    cardsOf(member).slice(6).map(card),
    ...homeAndProfile(member, '/me/setup'),
  ];
  return steps;
};

const journeyOf = (member: Member) =>
  JOURNEY === 'main'
    ? mainJourney(member)
    : JOURNEY === 'before'
      ? beforeJourney(member)
      : afterJourney(member);

const runSignups = async () => {
  db.reset();
  resetHttp();
  installSyntheticUpstream();
  setUpstreamConditions(UPSTREAM);
  vi.useFakeTimers({ now: START, shouldAdvanceTime: true, toFake: ['Date'] });

  const fleet = await createFleet(INSTANCES);
  const apiCdn = createCdn(fleet.handle, () => Date.now());
  const counts = { apiCdnHits: 0, apiRequests: 0, failed: 0 };
  const web = createWeb(
    async (read) => {
      counts.apiRequests++;
      const headers: Record<string, string> = { 'x-api-key': 'test-api-key' };
      if (read.as) headers.authorization = `Bearer test-token:${read.as}`;
      const answer = await apiCdn.request(read.path, { headers });
      // a failing read would skew every number: the run fails on any
      if (answer.status >= 500) {
        counts.failed++;
        process.stderr.write(
          `[load] ${answer.status} ${read.path} ${answer.body.slice(0, 300)}\n`,
        );
      }
      if (answer.outcome === 'hit' || answer.outcome === 'stale') {
        counts.apiCdnHits++;
      }
      return answer;
    },
    () => Date.now(),
  );

  const failures = { failed: 0, throttled: 0 };
  const random = createRandom(7);
  const play = async (member: Member) => {
    for (const step of journeyOf(member)) {
      await Promise.all(step.map((request) => web.request(request)));
    }
  };

  const wave = (offset: number) =>
    Array.from({ length: USERS }, (_, index) =>
      createMember(random, offset + index),
    );

  const batch = async (label: string, members: ReadonlyArray<Member>) => {
    for (const member of members) {
      seedUser({ country: member.region, id: member.id });
    }
    web.resetStats();
    fleet.resetStats();
    resetRequests();
    counts.apiCdnHits = 0;
    counts.apiRequests = 0;
    counts.failed = 0;
    const pending: Promise<void>[] = [];
    const startedAt = performance.now();
    for (const [index, member] of members.entries()) {
      const due = startedAt + (index * BURST_SECONDS * 1000) / USERS;
      const wait = due - performance.now();
      if (wait > 0) await sleep(wait);
      pending.push(play(member));
    }
    await Promise.all(pending);

    const per = (value: number) => Math.round((value / USERS) * 10) / 10;
    const share = (part: number, whole: number) =>
      whole ? Math.round((part / whole) * 100) / 100 : 0;
    const w = web.stats();
    const lambda = fleet.stats();
    failures.failed += counts.failed;
    failures.throttled += lambda.throttled;
    const tmdb = callsPerSecond(TMDB).reduce((sum, count) => sum + count, 0);
    writeReport({
      batch: label,
      commit: process.env.LOAD_LABEL ?? 'unlabelled',
      config: {
        burstSeconds: BURST_SECONDS,
        instances: INSTANCES,
        users: USERS,
      },
      failed: counts.failed,
      journey: JOURNEY,
      perMember: {
        apiCdnHitShare: share(counts.apiCdnHits, counts.apiRequests),
        apiInvocations: per(lambda.served + lambda.throttled),
        apiRequests: per(counts.apiRequests),
        lambdaMs: per(lambda.busyMs),
        tmdbCalls: per(tmdb),
        useCacheHitShare: share(
          w.useCacheHits,
          w.useCacheHits + w.useCacheMisses,
        ),
        vercelCdnHitShare: share(w.cdnHits, w.requests),
        vercelFunctionRuns: per(w.functionRuns),
        webRequests: per(w.requests),
      },
      throttled: lambda.throttled,
      // what still reaches TMDB, by path pattern, per member
      tmdbByPath: Object.fromEntries(
        Object.entries(
          Object.groupBy(
            requestedUrls().filter((url) => url.host === TMDB),
            (url) => url.pathname.replace(/\/\d+/g, '/:id'),
          ),
        )
          .map(([path, urls]) => [path, per(urls?.length ?? 0)] as const)
          .sort(([, a], [, b]) => b - a),
      ),
    });
  };

  await batch('cold', wave(0));
  const warm = wave(USERS);
  await batch('warm', warm);
  // the warm wave's members again, as new accounts: what's left once a
  // region's services, cards and searches are all cached
  await batch(
    'repeat',
    warm.map((member, index) => ({
      ...member,
      id: `01JLOADREP${String(index).padStart(16, '0')}`,
    })),
  );
  expect(failures).toEqual({ failed: 0, throttled: 0 });
  vi.useRealTimers();
};

describe.runIf(RUN)('sign-up burst', () => {
  afterAll(() => {
    vi.useRealTimers();
  });
  it(`journey ${JOURNEY}`, runSignups, 600_000);
});
