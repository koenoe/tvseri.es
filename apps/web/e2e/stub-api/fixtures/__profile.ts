import type { ListItemFacts, TvSeries } from '@tvseri.es/schemas';

import type { StubRequest, StubResponse, StubRoute } from '../types.ts';
import { providerInputs } from './settings/providerInput.ts';
import { nextSeasonNoDateYet } from './show/nextSeason.ts';
import { calendarOf } from './user-profile/calendar.ts';
import {
  heavyCircle,
  heavyLedger,
  heavyLedgerDetail,
  heavyMatch,
  heavyWaitingFor,
  miraLedger,
  miraLedgerDetail,
  miraWaitingFor,
} from './user-profile/heavy.ts';
import { fail, ok, viewerIdOf } from './user-profile/http.ts';
import {
  libraryIds,
  listCount,
  listPage,
  statsGenres,
  statsProviders,
  statsSummary,
  statsWeekly,
} from './user-profile/library.ts';
import { isOutageId } from './user-profile/outage.ts';
import {
  alexHeldEpisodes,
  alexHeldLater,
  alexLedger,
  alexLedgerDetail,
  alexWaitingFor,
} from './user-profile/overview.ts';
import { overviewOf } from './user-profile/overviews.ts';
import {
  historyItems,
  UNDATED,
  watchedPage,
} from './user-profile/pages-diary.ts';
import {
  catalogueShow,
  progressOf,
  seasonSizes,
} from './user-profile/pages-library.ts';
import {
  PEOPLE,
  type PersonName,
  PROVIDERS,
  personById,
  personByUsername,
  publicUser,
} from './user-profile/people.ts';
import { identity, showById } from './user-profile/shows.ts';
import {
  circle,
  followPage,
  follows,
  match,
  writeFollow,
} from './user-profile/social.ts';
import { sourceCounts } from './user-profile/sources.ts';
import { day, daysAgo } from './user-profile/time.ts';
import { withWatching } from './user-profile/watchingFollows.ts';

/**
 * The profile page's stub routes, per invented person
 * (`user-profile/people.ts`). The file name sorts before `_home.ts`, so these
 * answer before Home's `/me*` routes; a request that isn't about these people
 * gets no answer here and the next matching fixture decides. The viewer's
 * library ids and per-show prefs are the show store's (`show.ts`): an answer
 * here would shadow its state, so a mark or a skip would never read back.
 */

type Name = PersonName;

const nameOf = (id: string | undefined): Name | null => {
  // an outage profile reads as juno (`user-profile/outage.ts`)
  if (isOutageId(id)) {
    return 'juno';
  }
  const person = id ? personById(id) : undefined;
  return person ? (person.user.username as Name) : null;
};

const viewerOf = (request: StubRequest): Name | null =>
  nameOf(viewerIdOf(request.headers) ?? undefined);

/** `user()` + `requireAuth()`: someone else's id passes on, 401 without a token */
const withOwner = (
  request: StubRequest,
  handle: (owner: Name, viewer: Name | null) => StubResponse,
  { auth = false }: Readonly<{ auth?: boolean }> = {},
): StubResponse | undefined => {
  const owner = nameOf(request.params.id);
  if (!owner) {
    return undefined;
  }
  const viewer = viewerOf(request);
  if (auth && !viewer) {
    return fail(401, 'Authentication required');
  }
  return handle(owner, viewer);
};

/** `/me/*`: 401 without a token; another fixture's viewer passes on */
const withViewer = (
  request: StubRequest,
  handle: (viewer: Name) => StubResponse,
): StubResponse | undefined => {
  if (!request.headers.authorization) {
    return fail(401, 'Authentication required');
  }
  const viewer = viewerOf(request);
  return viewer ? handle(viewer) : undefined;
};

const heldLaterOf = (name: Name) =>
  name === 'alex' || name === 'rae' ? alexHeldLater() : [];

const waitingForOf = (name: Name) =>
  name === 'alex' || name === 'rae'
    ? alexWaitingFor()
    : name === 'marathonwatcher-2026'
      ? heavyWaitingFor()
      : name === 'mira'
        ? miraWaitingFor()
        : { items: [] };

/** An episode of The Gilded Age that aired two days ago (this month's, unless it's the 1st or 2nd) */
const AIRED = {
  ...identity('gildedAge'),
  date: day(-2),
  daysToGo: -2,
  episode: 2,
  kind: 'episode' as const,
  onWatchlist: false,
  provider: null,
  release: 'weekly' as const,
  season: 4,
};

/**
 * Calendar days the overview doesn't carry: alex has an episode today, and
 * both calendars a day that has passed. juno's calendar (a visitor's, as
 * alex reads it) is these days only: a premiere today of a show on her
 * watchlist, so its open day shows how a visitor's ticket reads.
 */
const extraDaysOf = (name: Name) =>
  name === 'alex'
    ? [
        ...alexHeldEpisodes(),
        {
          ...identity('midsomer'),
          date: day(0),
          daysToGo: 0,
          episode: 2,
          kind: 'episode' as const,
          onWatchlist: false,
          provider: null,
          release: 'weekly' as const,
          season: 26,
        },
        AIRED,
      ]
    : name === 'marathonwatcher-2026'
      ? [AIRED]
      : name === 'juno'
        ? [
            {
              ...identity('witchHat'),
              date: day(0),
              daysToGo: 0,
              episode: 1,
              kind: 'season-premiere' as const,
              onWatchlist: true,
              provider: null,
              release: 'weekly' as const,
              season: 2,
            },
          ]
        : [];

const calendarFor = (name: Name) =>
  calendarOf(
    overviewOf(name),
    waitingForOf(name),
    extraDaysOf(name),
    // alex's No date yet shows every Next season case
    name === 'alex' ? nextSeasonNoDateYet() : [],
  );

const ledgerOf = (name: Name) =>
  name === 'alex' || name === 'rae'
    ? // rae has the real-data shape: a show with 23 missing episodes
      alexLedger({ manyHoles: name === 'rae' })
    : name === 'marathonwatcher-2026'
      ? heavyLedger()
      : name === 'mira'
        ? miraLedger()
        : { shows: [] };

/** What the overview says of the ledger: its first show, or that there is none */
const ledgerHeadOf = (name: Name) => {
  // sam's ledger read fails, so its first show is alex's
  const [first] = ledgerOf(name === 'sam' ? 'alex' : name).shows;
  return first
    ? { missingCount: first.missingCount, seasonCount: first.seasonCount }
    : null;
};

const ledgerDetailOf = (name: Name, seriesId: number) =>
  name === 'alex' || name === 'rae'
    ? alexLedgerDetail(seriesId, { manyHoles: name === 'rae' })
    : name === 'marathonwatcher-2026'
      ? heavyLedgerDetail(seriesId)
      : name === 'mira'
        ? miraLedgerDetail(seriesId)
        : null;

/** `?include=facts`: what the favourites accordion draws per tile */
const factsOf = (owner: Name, id: number): ListItemFacts | null => {
  const show = showById(id);
  if (!show) {
    return null;
  }
  const ids = libraryIds(owner);
  const progress: ListItemFacts['progress'] = ids.watched.includes(id)
    ? { finishedAt: daysAgo(9), state: 'finished' }
    : ids.inProgress.includes(id)
      ? { season: show.seasons, state: 'watching' }
      : { state: 'none' };
  return {
    backdropImage: show.backdrop,
    progress,
    seasonCount: show.seasons,
    status: show.status,
    totalRuntime: show.runtime * show.episodes,
    type: show.type,
  };
};

/** `GET /series/:id` for the profile's shows (backdrop and title treatment) */
const seriesOf = (id: number): TvSeries | null => {
  const show = catalogueShow(id);
  if (!show) {
    return null;
  }
  // the split and the aired count the Library's progress and marking use
  const sizes = seasonSizes(show);
  const { aired } = progressOf(show);
  const before = (index: number) =>
    sizes.slice(0, index).reduce((sum, size) => sum + size, 0);
  return {
    backdropColor: '#1c2223',
    backdropImage: show.backdrop,
    backdropPath: show.backdrop ? `/${show.backdrop.split('/').pop()}` : '',
    // the schema's required fields in full (the cast below can't check
    // them): without them the show page a row links to throws reading
    // `createdBy.length` and `languages.length`
    countries: [],
    createdBy: [],
    description: '',
    firstAirDate: show.firstAired,
    genres: show.genres.map((name, index) => ({
      id: index + 1,
      name,
      slug: name.toLowerCase(),
    })),
    hasAired: true,
    id: show.id,
    languages: [],
    lastAirDate: show.firstAired,
    numberOfEpisodes: show.episodes,
    numberOfSeasons: show.seasons,
    originalLanguage: 'en',
    originalTitle: show.title,
    posterImage: show.poster,
    posterPath: show.poster ? `/${show.poster.split('/').pop()}` : '',
    releaseYear: show.firstAired.slice(0, 4),
    seasons: sizes.map((size, index) => ({
      airDate: show.firstAired,
      description: '',
      episodes: [],
      hasAired: aired > before(index),
      id: show.id * 100 + index + 1,
      numberOfAiredEpisodes: Math.max(0, Math.min(size, aired - before(index))),
      numberOfEpisodes: size,
      seasonNumber: index + 1,
      title: `Season ${index + 1}`,
    })),
    slug: show.slug,
    status: show.status,
    tagline: '',
    title: show.title,
    titleTreatmentImage: show.logo || undefined,
    type: show.type,
  } as unknown as TvSeries;
};

export const routes: readonly StubRoute[] = [
  {
    handle: (request) =>
      withViewer(request, (viewer) => ok(PEOPLE[viewer].user)),
    path: '/me',
  },
  {
    handle: (request) =>
      withViewer(request, (viewer) =>
        // Waiting for and the held seasons ride along the full overview, as
        // the API answers it
        ok(
          request.query.get('view') === 'up-next'
            ? overviewOf(viewer)
            : {
                ...overviewOf(viewer),
                heldLater: heldLaterOf(viewer),
                ledger: ledgerHeadOf(viewer),
                waitingFor: waitingForOf(viewer),
              },
        ),
      ),
    path: '/me/overview',
  },
  {
    handle: (request) =>
      withViewer(request, (viewer) => ok(calendarFor(viewer))),
    path: '/me/calendar',
  },
  // Home's other personal rows: the API answers them for every member, so
  // a 404 would draw a failed row; the stub runs no picks, so they're empty
  {
    handle: (request) =>
      withViewer(request, () => ok({ items: [], source: null })),
    path: '/me/home/because-you-watched',
  },
  {
    handle: (request) =>
      withViewer(request, () =>
        ok({ genre: null, items: [], share: { matching: 0, sampled: 0 } }),
      ),
    path: '/me/home/more-genre',
  },
  {
    handle: (request) =>
      withViewer(request, (viewer) =>
        // sam's ledger read fails: the block's failed state, in its lane
        viewer === 'sam' ? fail(500, 'Internal error') : ok(ledgerOf(viewer)),
      ),
    path: '/me/ledger',
  },
  {
    handle: (request) =>
      withViewer(request, (viewer) => {
        const detail = ledgerDetailOf(viewer, Number(request.params.id));
        return detail ? ok(detail) : fail(404, 'Not found');
      }),
    path: '/me/ledger/:id',
  },
  {
    handle: (request) =>
      withViewer(request, (viewer) =>
        ok(viewer === 'marathonwatcher-2026' ? heavyCircle() : circle(viewer)),
      ),
    path: '/me/circle',
  },
  {
    // The list saved, as the API answers it (it names each service by id)
    handle: (request) =>
      withViewer(request, (viewer) => {
        const sent = providerInputs(request.body, [
          ...Object.values(PROVIDERS),
          ...(PEOPLE[viewer].user.watchProviders ?? []),
        ]);
        if (!sent) {
          return fail(400, 'Invalid body');
        }
        return ok({ ...PEOPLE[viewer].user, watchProviders: sent });
      }),
    method: 'PUT',
    path: '/me/watch-providers',
  },
  {
    handle: () => ok(Object.values(PROVIDERS)),
    path: '/discover/watch-providers',
  },

  {
    handle: ({ params }) => {
      const person = personByUsername(params.username ?? '');
      return person ? ok(publicUser(person)) : undefined;
    },
    path: '/user/by-username/:username',
  },
  {
    handle: (request) =>
      withOwner(request, (owner) => ok({ count: PEOPLE[owner].episodes })),
    path: '/user/:id/watched/count',
  },
  {
    handle: (request) =>
      withOwner(request, (owner) =>
        ok({
          count:
            request.params.list === 'watched'
              ? PEOPLE[owner].finished
              : listCount(owner, request.params.list ?? ''),
        }),
      ),
    path: '/user/:id/list/:list/count',
  },
  {
    handle: (request) =>
      withOwner(request, (owner) => ok({ count: PEOPLE[owner].followers })),
    path: '/user/:id/followers/count',
  },
  {
    handle: (request) =>
      withOwner(request, (owner) => ok({ count: PEOPLE[owner].following })),
    path: '/user/:id/following/count',
  },
  {
    handle: (request) =>
      withOwner(
        request,
        (owner) => {
          const page = listPage(
            owner,
            request.params.list ?? '',
            request.query.get('cursor'),
            Number(request.query.get('limit') ?? 20),
          );
          if (request.query.get('include') !== 'facts') {
            return ok(page);
          }
          return ok({
            ...page,
            items: page.items.map((item) => ({
              ...item,
              facts: factsOf(owner, item.id),
            })),
          });
        },
        { auth: true },
      ),
    path: '/user/:id/list/:list',
  },
  {
    handle: (request) =>
      withOwner(
        request,
        (owner) => {
          const page = watchedPage(historyItems(owner), request.query);
          return 'error' in page ? fail(400, page.error) : ok(page);
        },
        { auth: true },
      ),
    path: '/user/:id/watched',
  },
  {
    handle: (request) =>
      withOwner(
        request,
        (owner) => ok(sourceCounts(historyItems(owner), UNDATED[owner] ?? 0)),
        { auth: true },
      ),
    path: '/user/:id/watched/sources',
  },
  {
    handle: (request) =>
      withOwner(request, (owner) => ok(calendarFor(owner)), { auth: true }),
    path: '/user/:id/calendar',
  },
  {
    handle: (request) =>
      withOwner(request, (owner) => ok(overviewOf(owner)), { auth: true }),
    path: '/user/:id/overview',
  },
  {
    handle: (request) =>
      withOwner(
        request,
        (owner, viewer) =>
          viewer === owner
            ? fail(400, 'No match with yourself')
            : owner === 'marathonwatcher-2026'
              ? ok(heavyMatch(viewer ? follows(viewer, owner) : false))
              : ok(match(viewer as Name, owner)),
        { auth: true },
      ),
    path: '/user/:id/match',
  },
  {
    handle: (request) =>
      withOwner(
        request,
        (owner, viewer) =>
          withWatching(
            request.query,
            followPage(owner, 'followers', viewer, {
              circle: request.query.has('include'),
            }),
          ),
        {
          auth: true,
        },
      ),
    path: '/user/:id/followers',
  },
  {
    handle: (request) =>
      withOwner(
        request,
        (owner, viewer) =>
          withWatching(
            request.query,
            followPage(owner, 'following', viewer, {
              circle: request.query.has('include'),
            }),
          ),
        {
          auth: true,
        },
      ),
    path: '/user/:id/following',
  },
  {
    // does :id follow :fid
    handle: (request) =>
      withOwner(
        request,
        (owner) => {
          const other = nameOf(request.params.fid);
          return ok({ value: other ? follows(owner, other) : false });
        },
        { auth: true },
      ),
    path: '/user/:id/following/:fid',
  },
  {
    handle: (request) =>
      withOwner(
        request,
        (owner, viewer) => {
          if (viewer) {
            writeFollow(viewer, owner, true);
          }
          return ok({ message: 'OK' });
        },
        { auth: true },
      ),
    method: 'POST',
    path: '/user/:id/follow',
  },
  {
    handle: (request) =>
      withOwner(
        request,
        (owner, viewer) => {
          if (viewer) {
            writeFollow(viewer, owner, false);
          }
          return ok({ message: 'OK' });
        },
        { auth: true },
      ),
    method: 'DELETE',
    path: '/user/:id/unfollow',
  },

  // This year (public, `stats` cache life)
  {
    handle: (request) => withOwner(request, (owner) => ok(statsSummary(owner))),
    path: '/user/:id/stats/:year/summary',
  },
  {
    // the Stats page's Totals read it beside the summary (no favourites dated in a year here)
    handle: (request) =>
      withOwner(request, () => ok({ current: 0, previous: 0 })),
    path: '/user/:id/stats/:year/favorites-count',
  },
  {
    handle: (request) => withOwner(request, (owner) => ok(statsWeekly(owner))),
    path: '/user/:id/stats/:year/weekly',
  },
  {
    handle: (request) => withOwner(request, (owner) => ok(statsGenres(owner))),
    path: '/user/:id/stats/:year/genres',
  },
  {
    handle: (request) =>
      withOwner(request, (owner) => ok(statsProviders(owner))),
    path: '/user/:id/stats/:year/providers',
  },
  {
    handle: (request) => withOwner(request, () => ok({ timeZone: 'UTC' })),
    path: '/user/:id/stats/zone',
  },
  {
    // the year's Share card reads it from December (no series per week here)
    handle: (request) => withOwner(request, () => ok({ shows: [] })),
    path: '/user/:id/stats/:year/shows',
  },

  {
    handle: ({ params }) => {
      const series = seriesOf(Number(params.id));
      return series ? ok(series) : undefined;
    },
    path: '/series/:id',
  },
];
