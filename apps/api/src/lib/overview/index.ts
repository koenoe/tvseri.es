import type {
  BingeDay,
  ComingUpItem,
  Overview,
  PausedItem,
  SeriesFacts,
  SeriesPrefs,
  UpNextItem,
  WaitingFor,
  WatchingNow,
} from '@tvseri.es/schemas';

import {
  allOutDayOf,
  analyzeShow,
  bingeSeasonOf,
  buildAlmostDone,
  buildCatchingUp,
  buildComingUp,
  buildHeldLater,
  buildOutNow,
  buildPaused,
  buildUpNext,
  datedLater,
  isStale,
  isStopped,
  needsNextAirDate,
  returnsSoon,
  type ShowState,
  upNextStates,
  type WatchedEpisode,
  waitingForLater,
  watchingNowOf,
} from '@tvseri.es/utils';

import { bingeDayFor, bingeKey, readBingeDays } from '@/lib/bingeDay';
import {
  EMPTY_PREFS,
  getAllSeriesPrefs,
  getSeriesPrefsMany,
} from '@/lib/db/prefs';
import {
  type FollowedShow,
  followedShows,
  MAX_IN_PROGRESS,
  readInProgress,
  readWatchlist,
  watchProviderOf,
} from '@/lib/followed';
import { readShowItems } from '@/lib/rollups';
import {
  releaseOf,
  type SeasonEpisode,
  seasonEpisodes,
} from '@/lib/seasonEpisodes';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { getSeriesRuntimes } from '@/lib/seriesRuntimes';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { withTmdbCap } from '@/lib/upstream/requestCap';
import { readWaitingFor } from '@/lib/waitingFor';
import { createLimiter } from '@/utils/limit';
import { orLeaveOut } from '@/utils/orLeaveOut';

// Enrichment per request: titles of the first Up next tiles, and release,
// binge day and provider of the first tickets (seasons cached and shared,
// providers per request)
const MAX_TITLES = 3;
const MAX_TICKETS = 10;
/**
 * TMDB calls the episode tickets' season reads may make (cached reads are
 * free; a premiere's read is never capped): the nearest go first, a cold
 * profile fills in over a few views, and a ticket left out says "Weekly"
 */
const MAX_TICKET_SEASON_CALLS = 5;

/**
 * The seasons of the first few Up next tiles (their episode titles and air
 * dates), by show. Which shows those are doesn't depend on the runtimes, so
 * the reads start beside them.
 */
const readTitleSeasons = async (
  states: ReadonlyArray<ShowState>,
): Promise<ReadonlyMap<number, ReadonlyArray<SeasonEpisode> | undefined>> =>
  new Map(
    await Promise.all(
      upNextStates(states)
        .slice(0, MAX_TITLES)
        .map(async (state) => {
          const { season } = state.nextUp;
          const episodes = (
            await orLeaveOut('Overview: season', () =>
              seasonEpisodes(state.facts.id, [season]),
            )
          )?.get(season);
          return [state.facts.id, episodes] as const;
        }),
    ),
  );

const withEpisodeTitles = (
  items: ReadonlyArray<UpNextItem>,
  seasons: ReadonlyMap<number, ReadonlyArray<SeasonEpisode> | undefined>,
) => {
  const head = items.slice(0, MAX_TITLES).map((item) => {
    const episode = seasons
      .get(item.seriesId)
      ?.find((candidate) => candidate.episodeNumber === item.episode);
    return episode
      ? { ...item, airDate: episode.airDate, episodeTitle: episode.title }
      : item;
  });
  return [...head, ...items.slice(MAX_TITLES)];
};

/** The binge days the overview read already (`withBingeDays`), by `bingeKey` */
type KnownBingeDays = ReadonlyMap<string, BingeDay | null>;

/**
 * The first tickets' seasons, through the shared season cache, for a premiere's
 * release and a weekly season's binge day. A premiere's read is uncapped; only
 * the episode tickets' reads count against `MAX_TICKET_SEASON_CALLS`. A held
 * ticket has its binge day already, and a season `withBingeDays` read isn't
 * read again.
 */
const readTicketSeasons = async (
  tickets: ReadonlyArray<ComingUpItem>,
  known: KnownBingeDays,
) => {
  // one limiter per group: a queued read runs in its own group's cap
  const read = (
    limit: ReturnType<typeof createLimiter>,
    ticket: ComingUpItem,
  ) =>
    limit(() =>
      orLeaveOut('Overview: ticket season', async () =>
        (await seasonEpisodes(ticket.seriesId, [ticket.season])).get(
          ticket.season,
        ),
      ),
    );
  const isPremiere = (ticket: ComingUpItem) =>
    ticket.kind === 'season-premiere';
  const wantsEpisodes = (ticket: ComingUpItem) =>
    !ticket.waiting &&
    !isPremiere(ticket) &&
    !known.has(bingeKey(ticket.seriesId, ticket.season));
  const premiereLimit = createLimiter(TMDB_CONCURRENCY);
  const episodeLimit = createLimiter(TMDB_CONCURRENCY);
  const [premieres, episodes] = await Promise.all([
    Promise.all(
      tickets.map((ticket) =>
        isPremiere(ticket) ? read(premiereLimit, ticket) : undefined,
      ),
    ),
    withTmdbCap(MAX_TICKET_SEASON_CALLS, () =>
      Promise.all(
        tickets.map((ticket) =>
          wantsEpisodes(ticket) ? read(episodeLimit, ticket) : undefined,
        ),
      ),
    ),
  ]);
  return tickets.map((_, index) => premieres[index] ?? episodes[index]);
};

/**
 * The first tickets' release style (premieres; an episode's comes from the
 * facts), the day all of their season is out (every weekly season, not
 * only one waited for) and where to watch
 */
const withTicketDetails = async (
  tickets: ReadonlyArray<ComingUpItem>,
  country: string | undefined,
  factsOf: (seriesId: number) => SeriesFacts | undefined,
  known: KnownBingeDays,
) => {
  const head = tickets.slice(0, MAX_TICKETS);
  const [seasons, providers] = await Promise.all([
    readTicketSeasons(head, known),
    Promise.all(
      head.map((ticket) =>
        watchProviderOf(ticket.seriesId, country, 'Overview: ticket provider'),
      ),
    ),
  ]);
  const detailed = head.map((ticket, index) => {
    const episodes = seasons[index];
    const facts = factsOf(ticket.seriesId);
    const binge =
      episodes && facts
        ? bingeDayFor(facts, ticket.season, episodes)
        : known.get(bingeKey(ticket.seriesId, ticket.season));
    const allOut = ticket.waiting ? ticket.allOut : allOutDayOf(binge);
    return {
      ...ticket,
      ...(allOut && { allOut }),
      provider: providers[index] ?? null,
      release:
        ticket.kind === 'season-premiere'
          ? ((episodes && releaseOf(episodes)) ?? ticket.release)
          : ticket.release,
    };
  });
  return [...detailed, ...tickets.slice(MAX_TICKETS)];
};

/**
 * Finished shows that return within 30 days are tickets too (a season
 * waited for is a state's binge ticket instead: `waiting`)
 */
const finishedTickets = (
  followed: ReadonlyArray<FollowedShow>,
  waiting: ReadonlyMap<number, unknown>,
): ComingUpItem[] =>
  followed
    .flatMap((show) =>
      show.from === 'finished' && !waiting.has(show.seriesId)
        ? [show.item]
        : [],
    )
    .filter(returnsSoon)
    .map((item) => ({
      date: item.nextDate,
      daysToGo: item.daysToGo,
      episode: item.nextEpisode ?? 1,
      ...(item.finishedAt && { finishedAt: item.finishedAt }),
      // readWaitingFor already worked out premiere, finale or episode from TMDB's
      // season size; a finale guessed from the number alone came out "episode"
      kind:
        item.nextKind ??
        (item.nextEpisode === 1 ? 'season-premiere' : 'episode'),
      onWatchlist: false,
      posterImage: item.posterImage,
      provider: null,
      release: null,
      season: item.nextSeason,
      seriesId: item.seriesId,
      slug: item.slug,
      title: item.title,
    }));

/**
 * Paused looks at every In progress show up to this many, not only the
 * `MAX_IN_PROGRESS` most recent the other blocks read: the stalest shows are
 * the ones it is for. Past those, only shows whose place (the last watch)
 * is 3 months old are read, in batches (facts, prefs, summaries).
 */
const MAX_PAUSED_SCAN = 300;
/** TMDB calls for the older shows' facts (missing ones); later views fill the rest */
const MAX_PAUSED_TMDB_CALLS = 10;

/** Seasons read for Paused's next episodes (cached, shared), and their TMDB calls */
const MAX_NEXT_DATES = 10;

type ListedShow = Awaited<ReturnType<typeof readInProgress>>[number];

/**
 * The air dates of the next episodes Paused needs and the facts don't have
 * (`needsNextAirDate`: a season back from a break), from their seasons
 * (cached, shared), for at most `MAX_NEXT_DATES` shows. A season that can't
 * be read leaves its show to the last watch.
 */
const nextAirDates = async (
  states: ReadonlyArray<ShowState>,
  now: number,
): Promise<Map<number, string>> => {
  const wanted = states
    .filter((state) => needsNextAirDate(state, now))
    .slice(0, MAX_NEXT_DATES);
  const found = await withTmdbCap(MAX_NEXT_DATES, () =>
    Promise.all(
      wanted.map(async (state) => {
        const next = state.nextUp as NonNullable<ShowState['nextUp']>;
        const episodes = (
          await orLeaveOut('Overview: paused season', () =>
            seasonEpisodes(state.facts.id, [next.season]),
          )
        )?.get(next.season);
        const airDate = episodes?.find(
          (candidate) => candidate.episodeNumber === next.episode,
        )?.airDate;
        return airDate ? ([state.facts.id, airDate] as const) : null;
      }),
    ),
  );
  return new Map(found.filter((entry) => entry !== null));
};

/**
 * The In progress shows past the first `MAX_IN_PROGRESS`, for Paused only:
 * the stale ones by their place, analysed from their facts (shared, cached;
 * at most `MAX_PAUSED_TMDB_CALLS` TMDB calls), prefs and summaries.
 */
const olderStates = async (
  userId: string,
  older: ReadonlyArray<ListedShow>,
  prefs: ReadonlyMap<number, SeriesPrefs>,
  now: number,
): Promise<ShowState[]> => {
  const ids = older
    .filter((item) => isStale(item.createdAt ?? 0, now))
    .map((item) => item.id);
  if (ids.length === 0) return [];
  // A stopped show is never asked about: no facts or items read for it
  const shown = ids.filter((id) => !isStopped(prefs.get(id)));
  if (shown.length === 0) return [];
  const [facts, watched] = await Promise.all([
    withTmdbCap(MAX_PAUSED_TMDB_CALLS, () => getSeriesFacts(shown)),
    readShowItems(userId, shown),
  ]);
  return shown.flatMap((id) => {
    const showFacts = facts.get(id);
    return showFacts
      ? [
          analyzeShow(
            {
              facts: showFacts,
              prefs: prefs.get(id) ?? EMPTY_PREFS,
              watched: watched.get(id) ?? [],
            },
            now,
          ),
        ]
      : [];
  });
};

const readPaused = async (
  userId: string,
  states: ReadonlyArray<ShowState>,
  older: ReadonlyArray<ListedShow>,
  prefs: ReadonlyMap<number, SeriesPrefs>,
  now: number,
): Promise<PausedItem[]> => {
  const all = [...states, ...(await olderStates(userId, older, prefs, now))];
  return buildPaused(all, now, await nextAirDates(all, now));
};

type OverviewOptions = Readonly<{
  /**
   * Only Up next (the visitor page's Watching now and Also watching): skips
   * the watchlist, the finished shows, Coming up and the ticket lookups; every other
   * block comes back empty.
   */
  upNextOnly?: boolean;
}>;

/**
 * The states with their binge day (`bingeSeasonOf`'s season: the one
 * waited for, else Up next's airing one), all read in one capped call
 * (`readBingeDays`); a failed read leaves `binge` undefined
 */
const withBingeDays = async (
  groups: ReadonlyArray<ReadonlyArray<ShowState>>,
): Promise<ReadonlyArray<ReadonlyArray<ShowState>>> => {
  const reads = groups.flat().flatMap((state) => {
    const season = bingeSeasonOf(state);
    return season === null ? [] : [{ facts: state.facts, season }];
  });
  const days = await readBingeDays(reads);
  return groups.map((states) =>
    states.map((state) => {
      const season = bingeSeasonOf(state);
      const key = season === null ? null : bingeKey(state.facts.id, season);
      return key && days.has(key)
        ? { ...state, binge: days.get(key) ?? null }
        : state;
    }),
  );
};

/** The binge days `withBingeDays` read (a failed read is absent) */
const knownBingeDays = (states: ReadonlyArray<ShowState>): KnownBingeDays =>
  new Map(
    states.flatMap((state) => {
      const season = bingeSeasonOf(state);
      return season === null || state.binge === undefined
        ? []
        : [[bingeKey(state.facts.id, season), state.binge] as const];
    }),
  );

const NOTHING_WAITING: WaitingFor = { items: [] };

/**
 * Up next's series: the most recent In progress ones (`MAX_IN_PROGRESS`),
 * each analysed from its facts, prefs and watched items; one TMDB doesn't
 * know is left out. The overview and what someone is watching now both
 * start here, by the same rule (`upNextStates`).
 */
const analyzeTracked = (
  tracked: ReadonlyArray<Readonly<{ id: number }>>,
  read: Readonly<{
    facts: ReadonlyMap<number, SeriesFacts>;
    prefs: ReadonlyMap<number, SeriesPrefs>;
    watched: ReadonlyMap<number, ReadonlyArray<WatchedEpisode>>;
  }>,
  now: number,
): ShowState[] =>
  tracked.flatMap((item) => {
    const showFacts = read.facts.get(item.id);
    return showFacts
      ? [
          analyzeShow(
            {
              facts: showFacts,
              prefs: read.prefs.get(item.id) ?? EMPTY_PREFS,
              watched: read.watched.get(item.id) ?? [],
            },
            now,
          ),
        ]
      : [];
  });

/**
 * TMDB calls one follow list page or Circle may make for the facts of the
 * people's series. Stored facts are free (stale ones are served) and a
 * member's own views keep theirs stored; only a series with none stored
 * past the cap is left out of that view, as it would be from their Up next
 * if TMDB couldn't be read, until a later view stores it.
 */
const MAX_WATCHING_TMDB_CALLS = 20;
const WATCHING_CONCURRENCY = 10;

/**
 * What someone is watching now (`watchingNowOf`: Up next's first series),
 * read as their Up next is: their In progress series, prefs, watched items
 * and facts.
 */
const readWatchingNow = async (
  userId: string,
  now: number,
): Promise<WatchingNow | null> => {
  const tracked = await readInProgress(userId);
  if (tracked.length === 0) {
    return null;
  }
  const ids = tracked.map((item) => item.id);
  const [facts, prefs, watched] = await Promise.all([
    getSeriesFacts(ids),
    getSeriesPrefsMany(userId, ids),
    readShowItems(userId, ids),
  ]);
  return watchingNowOf(analyzeTracked(tracked, { facts, prefs, watched }, now));
};

/** `readWatchingNow` for each of many people (the follow lists, Circle) */
export const readWatchingNowMany = (
  userIds: ReadonlyArray<string>,
  now: number,
): Promise<ReadonlyMap<string, WatchingNow | null>> => {
  const limit = createLimiter(WATCHING_CONCURRENCY);
  return withTmdbCap(MAX_WATCHING_TMDB_CALLS, async () => {
    const read = await Promise.all(
      userIds.map((id) =>
        limit(async () => [id, await readWatchingNow(id, now)] as const),
      ),
    );
    return new Map(read);
  });
};

/**
 * The profile overview, computed per request: the in-progress shows
 * (facts, prefs, per-show summaries) feed Up next, Almost done, Out now,
 * Catching up and Paused; Coming up adds the watchlist and the finished shows
 * that return within 30 days.
 */
export const getOverview = async (
  userId: string,
  country: string | undefined,
  now: number,
  { upNextOnly = false }: OverviewOptions = {},
): Promise<Overview> => {
  const [inProgress, saved, finished] = await Promise.all([
    readInProgress(userId, upNextOnly ? MAX_IN_PROGRESS : MAX_PAUSED_SCAN),
    upNextOnly ? [] : readWatchlist(userId),
    upNextOnly ? null : readWaitingFor(userId, now),
  ]);
  const waiting = finished?.waitingFor ?? NOTHING_WAITING;
  const tracked = inProgress.slice(0, MAX_IN_PROGRESS);

  // Each show's items: their summaries in one read (a show without one is
  // read itself); a failed read fails the request rather than showing the
  // show as unwatched
  const trackedIds = tracked.map((item) => item.id);
  // Every show's prefs in one Query: a wait for the full season may be
  // chosen for a watchlist or finished show before its season starts
  const [facts, prefs, watched] = await Promise.all([
    getSeriesFacts([...tracked, ...saved].map((item) => item.id)),
    getAllSeriesPrefs(userId),
    readShowItems(userId, trackedIds),
  ]);

  const analyzed = analyzeTracked(tracked, { facts, prefs, watched }, now);
  // Shows not in progress: only their prefs' wait matters here
  const unwatchedState = (showFacts: SeriesFacts) =>
    analyzeShow(
      {
        facts: showFacts,
        prefs: {
          ...EMPTY_PREFS,
          waitSeason: prefs.get(showFacts.id)?.waitSeason ?? null,
        },
        watched: [],
      },
      now,
    );
  const savedStates = saved.flatMap((item) => {
    const showFacts = facts.get(item.id);
    return showFacts ? [unwatchedState(showFacts)] : [];
  });
  const waitingFinished = waiting.items.flatMap((item) => {
    const showFacts = finished?.facts.get(item.seriesId);
    const state = showFacts && unwatchedState(showFacts);
    return state?.waiting ? [state] : [];
  });
  const titleSeasons = readTitleSeasons(analyzed);
  // Time left sums each episode's own runtime (cached, shared): only the
  // shows with an aired episode left need them. The binge days (one
  // capped read) start beside them
  const [runtimes, [withBinge, savedTicketStates, finishedTicketStates]] =
    await Promise.all([
      getSeriesRuntimes(
        analyzed
          .filter((state) => state.unwatched.length > 0)
          .map((state) => ({
            id: state.facts.id,
            seasons: state.facts.seasons,
          })),
      ),
      upNextOnly
        ? [analyzed, [], []]
        : withBingeDays([analyzed, savedStates, waitingFinished]),
    ]);
  const states = (withBinge ?? []).map((state) => ({
    ...state,
    runtimes: runtimes.get(state.facts.id) ?? {},
  }));
  if (upNextOnly) {
    return {
      almostDone: { closest: null, items: [] },
      catchingUp: [],
      comingUp: [],
      outNow: [],
      paused: [],
      upNext: withEpisodeTitles(buildUpNext(states), await titleSeasons),
    };
  }

  const trackedById = new Map(states.map((state) => [state.facts.id, state]));
  const savedById = new Map(
    (savedTicketStates ?? []).map((state) => [state.facts.id, state]),
  );
  const finishedWaiting = new Map(
    (finishedTicketStates ?? []).map((state) => [state.facts.id, state]),
  );
  const followed = followedShows({
    finished: waiting.items,
    inProgress: [...trackedById.keys()],
    prefs,
    watchlist: [...savedById.keys()],
  });
  const sources = followed.flatMap((show) => {
    const state =
      show.from === 'in-progress'
        ? trackedById.get(show.seriesId)
        : show.from === 'watchlist'
          ? savedById.get(show.seriesId)
          : finishedWaiting.get(show.seriesId);
    return state ? [{ onWatchlist: show.from === 'watchlist', state }] : [];
  });
  const own = buildComingUp(sources, now);
  const comingUp = [...own, ...finishedTickets(followed, finishedWaiting)].sort(
    (a, b) => a.date.localeCompare(b.date),
  );
  const nextDates = followed.map((show) =>
    show.from === 'finished'
      ? show.item.nextDate
      : facts.get(show.seriesId)?.nextEpisodeToAir?.airDate,
  );

  const [upNext, tickets, paused] = await Promise.all([
    titleSeasons.then((seasons) =>
      withEpisodeTitles(buildUpNext(states), seasons),
    ),
    withTicketDetails(
      comingUp,
      country,
      (id) => facts.get(id) ?? finished?.facts.get(id),
      knownBingeDays([...trackedById.values(), ...savedById.values()]),
    ),
    readPaused(userId, states, inProgress.slice(MAX_IN_PROGRESS), prefs, now),
  ]);

  return {
    almostDone: buildAlmostDone(states),
    catchingUp: buildCatchingUp(states, now),
    comingUp: tickets,
    datedLater: datedLater(nextDates, now),
    heldLater: buildHeldLater(sources, now),
    outNow: buildOutNow(states, now),
    paused,
    upNext,
    // Computed here anyway (Coming up's finished shows), so the profile
    // page needs no second request for it. A finished show with a season
    // waited for is its binge ticket or held row instead, or no row while
    // the binge day isn't dated: one row a show at most
    waitingFor: waitingForLater(waiting, finishedWaiting),
  };
};
