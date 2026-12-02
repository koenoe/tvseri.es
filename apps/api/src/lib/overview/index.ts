import type {
  ComingUpItem,
  Overview,
  PausedItem,
  SeriesFacts,
  UpNextItem,
  WaitingFor,
} from '@tvseri.es/schemas';
import { readBingeDay } from '@/lib/bingeDay';
import { getSeriesPrefsMany } from '@/lib/db/prefs';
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
import { withTmdbCap } from '@/lib/upstream/requestCap';
import { readWaitingFor } from '@/lib/waitingFor';
import { orLeaveOut } from '@/utils/orLeaveOut';

import { analyzeShow, type ShowState } from './analyze';
import {
  buildAlmostDone,
  buildCatchingUp,
  buildComingUp,
  buildOutNow,
  buildPaused,
  buildUpNext,
  datedLater,
  isStale,
  needsNextAirDate,
  returnsSoon,
  upNextStates,
  waitingForLater,
} from './blocks';

// Enrichment per request: titles of the first Up next tiles, and release +
// provider of the first tickets (seasons cached, providers per request)
const MAX_TITLES = 3;
const MAX_TICKETS = 10;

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

/** Episode titles and air dates for the first few Up next tiles */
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

/**
 * Release style (premieres; an episode's comes from the facts) and where to
 * watch for the first tickets
 */
const withTicketDetails = async (
  tickets: ReadonlyArray<ComingUpItem>,
  country: string | undefined,
) => {
  const detailed = await Promise.all(
    tickets.slice(0, MAX_TICKETS).map(async (ticket) => {
      const [episodes, provider] = await Promise.all([
        ticket.kind === 'season-premiere'
          ? orLeaveOut('Overview: ticket season', async () =>
              (await seasonEpisodes(ticket.seriesId, [ticket.season])).get(
                ticket.season,
              ),
            )
          : undefined,
        watchProviderOf(ticket.seriesId, country, 'Overview: ticket provider'),
      ]);
      return {
        ...ticket,
        provider,
        release: (episodes && releaseOf(episodes)) ?? ticket.release,
      };
    }),
  );
  return [...detailed, ...tickets.slice(MAX_TICKETS)];
};

/**
 * Finished shows that return within 30 days are tickets too (a held season
 * is a state's binge ticket instead: `held`)
 */
const finishedTickets = (
  followed: ReadonlyArray<FollowedShow>,
  held: ReadonlyMap<number, unknown>,
): ComingUpItem[] =>
  followed
    .flatMap((show) =>
      show.from === 'finished' && !held.has(show.seriesId) ? [show.item] : [],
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
  now: number,
): Promise<ShowState[]> => {
  const ids = older
    .filter((item) => isStale(item.createdAt ?? 0, now))
    .map((item) => item.id);
  if (ids.length === 0) return [];
  const prefs = await getSeriesPrefsMany(userId, ids);
  // A hidden show is never asked about: no facts or items read for it
  const shown = ids.filter((id) => prefs.get(id)?.paused !== 'hide');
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
              prefs: prefs.get(id) ?? NO_PREFS,
              watched: watched.get(id) ?? [],
            },
            now,
          ),
        ]
      : [];
  });
};

/**
 * Paused: the shows the other blocks read (`states`) and the older In
 * progress ones, with the next episode's air date where only its season has
 * it
 */
const readPaused = async (
  userId: string,
  states: ReadonlyArray<ShowState>,
  older: ReadonlyArray<ListedShow>,
  now: number,
): Promise<PausedItem[]> => {
  const all = [...states, ...(await olderStates(userId, older, now))];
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

/** Binge days read for held seasons (cached, shared), and their TMDB calls */
const MAX_BINGE_DAYS = 10;

/**
 * Held shows with their season's binge day (`readBingeDay`), for their one
 * Coming up ticket; a read that fails leaves the show without a ticket
 */
const withBingeDays = async (
  states: ReadonlyArray<ShowState>,
): Promise<ShowState[]> =>
  withTmdbCap(MAX_BINGE_DAYS, () =>
    Promise.all(
      states.map(async (state) =>
        state.held
          ? {
              ...state,
              binge:
                (await readBingeDay(state.facts, state.held.season)) ?? null,
            }
          : state,
      ),
    ),
  );

const NOTHING_WAITING: WaitingFor = { items: [] };
const NO_PREFS = { paused: null, pausedAt: null, skipped: [] } as const;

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
  // The watchlist's and finished shows' prefs too: a wait for the full
  // season may be chosen before the season starts
  const [facts, prefs, watched] = await Promise.all([
    getSeriesFacts([...tracked, ...saved].map((item) => item.id)),
    getSeriesPrefsMany(userId, [
      ...trackedIds,
      ...saved.map((item) => item.id),
      ...waiting.items.map((item) => item.seriesId),
    ]),
    readShowItems(userId, trackedIds),
  ]);

  const analyzed = tracked.flatMap((item) => {
    const showFacts = facts.get(item.id);
    return showFacts
      ? [
          analyzeShow(
            {
              facts: showFacts,
              prefs: prefs.get(item.id) ?? NO_PREFS,
              watched: watched.get(item.id) ?? [],
            },
            now,
          ),
        ]
      : [];
  });
  const titleSeasons = readTitleSeasons(analyzed);
  // Time left sums each episode's own runtime (cached, shared): only the
  // shows with an aired episode left need them
  const runtimes = await getSeriesRuntimes(
    analyzed
      .filter((state) => state.unwatched.length > 0)
      .map((state) => ({ id: state.facts.id, seasons: state.facts.seasons })),
  );
  const states = analyzed.map((state) => ({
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

  // Shows not in progress: only their prefs' wait matters here
  const unwatchedState = (showFacts: SeriesFacts) =>
    analyzeShow(
      {
        facts: showFacts,
        prefs: { ...NO_PREFS, waitSeason: prefs.get(showFacts.id)?.waitSeason },
        watched: [],
      },
      now,
    );
  const savedStates = saved.flatMap((item) => {
    const showFacts = facts.get(item.id);
    return showFacts ? [unwatchedState(showFacts)] : [];
  });
  const heldFinished = waiting.items.flatMap((item) => {
    const showFacts = finished?.facts.get(item.seriesId);
    const state = showFacts && unwatchedState(showFacts);
    return state?.held ? [state] : [];
  });
  const [ticketStates, savedTicketStates, finishedTicketStates] =
    await Promise.all([
      withBingeDays(states),
      withBingeDays(savedStates),
      withBingeDays(heldFinished),
    ]);

  const trackedById = new Map(
    ticketStates.map((state) => [state.facts.id, state]),
  );
  const savedById = new Map(
    savedTicketStates.map((state) => [state.facts.id, state]),
  );
  const finishedHeld = new Map(
    finishedTicketStates.map((state) => [state.facts.id, state]),
  );
  const followed = followedShows({
    finished: waiting.items,
    inProgress: [...trackedById.keys()],
    prefs,
    watchlist: [...savedById.keys()],
  });
  const own = buildComingUp(
    followed.flatMap((show) => {
      const state =
        show.from === 'in-progress'
          ? trackedById.get(show.seriesId)
          : show.from === 'watchlist'
            ? savedById.get(show.seriesId)
            : finishedHeld.get(show.seriesId);
      return state ? [{ onWatchlist: show.from === 'watchlist', state }] : [];
    }),
    now,
  );
  const comingUp = [...own, ...finishedTickets(followed, finishedHeld)].sort(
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
    withTicketDetails(comingUp, country),
    readPaused(userId, states, inProgress.slice(MAX_IN_PROGRESS), now),
  ]);

  return {
    almostDone: buildAlmostDone(states),
    catchingUp: buildCatchingUp(states, now),
    comingUp: tickets,
    datedLater: datedLater(nextDates, now),
    outNow: buildOutNow(states, now),
    paused,
    upNext,
    // Computed here anyway (Coming up's finished shows), so the profile
    // page needs no second request for it
    waitingFor: waitingForLater(waiting),
  };
};
