import 'server-only';

import {
  type AppProfileOverview,
  type Circle,
  GetStartedStatusSchema,
  type Ledger,
  type LibraryIds,
  type ListItemWithFacts,
  type Overview,
  SetupStatusSchema,
  type TasteMatchResponse,
  type TvSeries,
  type WatchedItem,
} from '@tvseri.es/schemas';
import {
  firstEpisodeOf,
  formatRuntime,
  knownColorOrEmpty,
  plural,
  todayUtc,
  yearWeekIndex,
} from '@tvseri.es/utils';
import type { ViewerContext } from '@/auth/viewerContext';
import { loadUpNextArt } from '@/components/up-next/loadUpNextArt';
import { apiFetch } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { LEVELS } from '@/lib/circle/levels';
import { formatAirWeekdayDate } from '@/lib/format/airDate';
import { statusLabel } from '@/lib/format/status';
import { resolveRegionFromParam } from '@/lib/geo';
import { STEP_ORDER, stepCopyFor } from '@/lib/home/getStartedCopy';

const IOS_STEP_COPY = stepCopyFor('ios');

import { showYears } from '@/lib/home/showFacts';
import { logoRatioOf } from '@/lib/home/slide';
import { isNewToViewer } from '@/lib/marking/librarySets';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import {
  closestLabel,
  finishLabel,
  seasonSegments,
} from '@/lib/profile/almostDoneCopy';
import { borrowable } from '@/lib/profile/borrowable';
import {
  factsLine as bothFactsLine,
  nextLabel as bothNextLabel,
  relationLine as bothRelationLine,
} from '@/lib/profile/bothCopy';
import { cardOfSeries } from '@/lib/profile/cardOfSeries';
import { pickReason, seasonsAndEpisodes } from '@/lib/profile/circleCopy';
import { readCount } from '@/lib/profile/counts';
import { favouriteFacts, suggestionFacts } from '@/lib/profile/favouriteFacts';
import { isGetStartedDone } from '@/lib/profile/getStartedDone';
import {
  circleLine,
  seasonsLabel as heroSeasonsLabel,
  visitorFacts,
} from '@/lib/profile/heroCopy';
import { isNewAccount } from '@/lib/profile/isNewAccount';
import { laterRows } from '@/lib/profile/later';
import {
  compatibilityLead,
  NO_SHARED_LINE,
  PROOF_SHOWS,
  proofParts,
  separatorBefore,
} from '@/lib/profile/matchCopy';
import { RELATION_LABEL, relationOf } from '@/lib/profile/relation';
import { runChips, runPlan, runwayView } from '@/lib/profile/runway';
import { theirRow, yourRow } from '@/lib/profile/splitCopy';
import { stackWatched } from '@/lib/profile/stackWatched';
import { seasonsLabel as deckSeasonsLabel } from '@/lib/profile/startCards';
import { nothingAhead } from '@/lib/profile/tickets';
import { unseenShows } from '@/lib/profile/unseenShows';
import { loadSeasonForWrite } from '@/lib/series/forWrite';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import { sentenceText, yearSentence } from '@/lib/stats/sentence';
import { loadYearSoFar } from '@/lib/stats/yearSoFar';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
import { streamingServices } from '@/lib/watchProviders/streamingServices';
import { resolveSetupAnswer } from '@/lib/welcome/setupPreview';

import { continueItemOf, thisWeekItemOf } from '../home/itemMappers';
import { buildLedgerAnswer } from './ledgerAnswer';
import {
  buildProfileIdentity,
  optionalProfileRead,
  readFollowValues,
  readTopRatedOrNull,
  readTrendingOrNull,
  requireAppProfile,
} from './profileUser';

type ListPage = Readonly<{ items: ReadonlyArray<ListItemWithFacts> }>;
type WatchedPage = Readonly<{ items: ReadonlyArray<WatchedItem> }>;

/**
 * A preview's head: the shelf's total (`readCount`), the web's number. 0
 * when nothing is shown, as the web's empty block says; the items shown
 * when the counter didn't load, never a blank head.
 */
const shelfTotal = (total: number | null, shown: number): number =>
  shown === 0 ? 0 : (total ?? shown);

type OwnerOverview = NonNullable<AppProfileOverview['owner']>;
/** One of the owner's lanes as drawn (null is its failed block) */
type OwnerLane<K extends keyof OwnerOverview> = NonNullable<OwnerOverview[K]>;

async function buildYearSoFarBlock(
  userId: string,
  username: string,
  createdAt: string,
  now: number,
): Promise<AppProfileOverview['yearSoFar']> {
  const year = new Date(now).getUTCFullYear();
  const data = await loadYearSoFar(userId, year);
  if (isUnavailable(data)) {
    return null;
  }
  const hasEpisodes = data.episodes > 0;
  const currentWeekIndex = yearWeekIndex(now, year);
  const weeks = Array.from(
    { length: currentWeekIndex + 1 },
    (_, i) => data.weeks[i] ?? 0,
  );
  const joinedYear = new Date(createdAt).getUTCFullYear() || year;
  const sentence = hasEpisodes
    ? sentenceText(
        yearSentence({
          genres: data.genres,
          joinedYear,
          longestStreakYet: false,
          provider: data.provider,
          state: 'current',
          summary: {
            current: {
              avgPerDay: 0,
              episodeCount: data.episodes,
              longestStreak: 0,
              seriesCount: data.series,
              totalRuntime: data.runtime,
            },
            previous: {
              avgPerDay: 0,
              episodeCount: 0,
              longestStreak: 0,
              seriesCount: 0,
              totalRuntime: 0,
            },
          },
          username,
          year,
        }),
      )
    : null;
  return {
    currentWeekIndex,
    hasEpisodes,
    sentence,
    weeks,
    year,
  };
}

/**
 * `GET /api/app/u/[username]/overview`: complete profile Overview answer
 * (identity + owner or visitor lanes, favourites accordion, recently watched,
 * and year so far).
 */
export async function answerProfileOverview(
  viewer: ViewerContext,
  username: string,
  regionParam: string | null,
): Promise<AppProfileOverview> {
  const resolved = await requireAppProfile(viewer, username);
  const { isOwner, user } = resolved;
  const now = Date.now();
  const today = todayUtc(now);
  // The owner's saved country, else where the phone is: Get started's
  // services are the ones the save names (`PUT /me/watch-providers`)
  const region = resolveRegionFromParam(
    isOwner ? await viewer.user() : null,
    regionParam,
  );

  const [
    followValues,
    overviewRaw,
    favouritesRaw,
    recentRaw,
    viewerLibrary,
    yearSoFar,
    favouritesTotal,
  ] = await Promise.all([
    readFollowValues(viewer.accessToken, viewer.id, user.id, isOwner),
    optionalProfileRead(
      isOwner
        ? apiFetch<Overview>('/me/overview', {
            accessToken: viewer.accessToken,
            query: { region },
          })
        : apiFetch<Overview>('/user/:id/overview', {
            accessToken: viewer.accessToken,
            params: { id: user.id },
          }),
    ),
    optionalProfileRead(
      apiFetch<ListPage>('/user/:id/list/:list', {
        accessToken: viewer.accessToken,
        params: { id: user.id, list: 'favorites' },
        query: { include: 'facts', limit: 5 },
      }),
    ),
    optionalProfileRead(
      apiFetch<WatchedPage>('/user/:id/watched', {
        accessToken: viewer.accessToken,
        params: { id: user.id },
        query: { limit: 100 },
      }),
    ),
    isOwner
      ? Promise.resolve(null)
      : optionalProfileRead(fetchLibraryIds(viewer.accessToken)),
    buildYearSoFarBlock(user.id, user.username, user.createdAt, now),
    // the head says the shelf's total, as the web's and the Library's do
    optionalProfileRead(readCount(user.id, 'favourites')),
  ]);

  const identity = await buildProfileIdentity(user, {
    follow: followValues,
    isOwner,
    overview: overviewRaw,
  });

  // Favourites (shared owner & visitor) + suggestions if owner is empty
  const favItems = favouritesRaw?.items.slice(0, 5) ?? [];
  const favSeriesList = await Promise.all(
    favItems.map((item) => optionalProfileRead(loadSeriesOrNull(item.id))),
  );
  const favEmptyNeedSuggestions =
    isOwner && favouritesRaw !== null && favItems.length === 0;
  const finishedSuggestionsRaw = favEmptyNeedSuggestions
    ? await optionalProfileRead(
        apiFetch<ListPage>('/user/:id/list/:list', {
          accessToken: viewer.accessToken,
          params: { id: user.id, list: 'watched' },
          query: { include: 'facts', limit: 4 },
        }),
      )
    : null;
  const suggItems = finishedSuggestionsRaw?.items.slice(0, 4) ?? [];
  const suggSeriesList = await Promise.all(
    suggItems.map((item) => optionalProfileRead(loadSeriesOrNull(item.id))),
  );

  // a list that didn't load is its failed block, never "no favourites"
  const favourites: AppProfileOverview['favourites'] = favouritesRaw && {
    items: favItems.map((item, idx) => {
      const series = favSeriesList[idx];
      const facts = item.facts
        ? favouriteFacts(item.facts, { history: isOwner, now }).map(
            (f) => f.text,
          )
        : [];
      const rel =
        !isOwner && viewerLibrary
          ? relationOf(viewerLibrary, item.id, { ownerFavourite: true })
          : null;
      return {
        backdrop: item.facts?.backdropImage || series?.backdropImage || '',
        backdropColor: knownColorOrEmpty(series?.backdropColor),
        facts,
        inFavourites: true,
        logo: series?.titleTreatmentImage ?? '',
        logoRatio: series ? logoRatioOf(series) : null,
        relation: rel ? { kind: rel, label: RELATION_LABEL[rel] } : null,
        seriesId: item.id,
        slug: item.slug,
        title: item.title,
      };
    }),
    suggestions: suggItems.map((item, idx) => {
      const series = suggSeriesList[idx];
      return {
        backdrop: item.facts?.backdropImage || series?.backdropImage || '',
        backdropColor: knownColorOrEmpty(series?.backdropColor),
        facts: item.facts
          ? suggestionFacts(item.facts, now).map((f) => f.text)
          : [],
        inFavourites: false,
        logo: series?.titleTreatmentImage ?? '',
        logoRatio: series ? logoRatioOf(series) : null,
        relation: null,
        seriesId: item.id,
        slug: item.slug,
        title: item.title,
      };
    }),
    totalCount: shelfTotal(favouritesTotal, favItems.length),
  };

  // Recently watched stacks: null when the history didn't load
  const recentlyWatched: AppProfileOverview['recentlyWatched'] =
    recentRaw &&
    stackWatched(recentRaw.items, 5, !isOwner).map((stack) => ({
      backdropColor: '',
      codeRange: stack.range,
      episodes: stack.episodes.map((ep) => ({
        code: ep.code,
        episode: ep.episode,
        runtime: 0,
        season: ep.season,
        watchedAt: ep.dateUnknown ? null : ep.watchedAt,
      })),
      isNewToYou:
        !isOwner &&
        viewerLibrary !== null &&
        isNewToViewer(viewerLibrary, stack.seriesId),
      latestWatchedAt:
        stack.episodes[0] && !stack.episodes[0].dateUnknown
          ? stack.episodes[0].watchedAt
          : null,
      poster: stack.poster ?? '',
      seriesId: stack.seriesId,
      slug: stack.slug,
      title: stack.title,
    }));

  let ownerBlock: AppProfileOverview['owner'] = null;
  let visitorBlock: AppProfileOverview['visitor'] = null;

  if (isOwner) {
    ownerBlock = await buildOwnerOverview(
      viewer,
      user.createdAt,
      user.username,
      region,
      overviewRaw,
      now,
      today,
    );
  } else {
    visitorBlock = await buildVisitorOverview(
      viewer,
      user.id,
      user.username,
      overviewRaw,
      viewerLibrary,
    );
  }

  return {
    favourites,
    identity,
    owner: ownerBlock,
    recentlyWatched,
    visitor: visitorBlock,
    yearSoFar,
  };
}

async function buildOwnerOverview(
  viewer: ViewerContext,
  createdAt: string,
  username: string,
  region: string,
  overview: Overview | null,
  now: number,
  today: string,
): Promise<OwnerOverview> {
  const token = viewer.accessToken;
  const checkGetStarted = isNewAccount(createdAt, now);

  const [
    getStartedRaw,
    setup,
    circleRaw,
    ledgerRaw,
    watchlistRaw,
    ownerLibrary,
    trendingRaw,
    topRatedRaw,
  ] = await Promise.all([
    checkGetStarted
      ? optionalProfileRead(
          apiFetch('/me/get-started', {
            accessToken: token,
            schema: GetStartedStatusSchema,
          }),
        )
      : Promise.resolve(null),
    optionalProfileRead(
      apiFetch('/me/setup', {
        accessToken: token,
        schema: SetupStatusSchema,
      }),
    ).then(async (status) =>
      resolveSetupAnswer(status, {
        handle: username,
        picked: (await viewer.user())?.watchProviders ?? [],
        region,
      }),
    ),
    optionalProfileRead(apiFetch<Circle>('/me/circle', { accessToken: token })),
    optionalProfileRead(apiFetch<Ledger>('/me/ledger', { accessToken: token })),
    optionalProfileRead(
      apiFetch<ListPage>('/user/:id/list/:list', {
        accessToken: token,
        params: { id: viewer.id, list: 'watchlist' },
        query: { include: 'facts', limit: 20 },
      }),
    ),
    optionalProfileRead(fetchLibraryIds(token)),
    readTrendingOrNull(),
    checkGetStarted ? readTopRatedOrNull() : Promise.resolve(null),
  ]);

  // Up next (or borrowed picks when empty); nothing when the overview failed
  const rawUpNext = overview?.upNext ?? [];
  let upNextItems: OwnerLane<'upNext'>['items'] = [];
  let borrowedPicks: OwnerLane<'upNext'>['borrowedPicks'] = [];
  const borrowedIds = new Set<number>();

  if (rawUpNext.length > 0) {
    const [firstArt, secondArt, firstSeries] = await Promise.all([
      optionalProfileRead(loadUpNextArt(rawUpNext[0]?.seriesId)),
      optionalProfileRead(loadUpNextArt(rawUpNext[1]?.seriesId)),
      rawUpNext[0]
        ? optionalProfileRead(loadSeriesOrNull(rawUpNext[0].seriesId))
        : Promise.resolve(null),
    ]);
    upNextItems = rawUpNext.map((item, idx) =>
      continueItemOf(
        item,
        now,
        idx === 0 ? firstArt : idx === 1 ? secondArt : null,
        idx === 0 ? knownColorOrEmpty(firstSeries?.backdropColor) : '',
      ),
    );
  } else if (overview !== null) {
    // borrowed picks fill an empty Up next, never a failed one
    const circleCandidates = (circleRaw?.picks ?? [])
      .slice(0, 3)
      .map((pick) => ({
        id: pick.show.id,
        listed: undefined as TvSeries | undefined,
        sourceLabel: circleLine(pick.kind, pick.people.length),
      }));
    const candidates =
      circleCandidates.length > 0
        ? circleCandidates
        : (trendingRaw ?? []).slice(0, 3).map((show) => ({
            id: show.id,
            listed: show,
            sourceLabel: 'Popular this week',
          }));
    for (const c of candidates) {
      borrowedIds.add(c.id);
    }
    const loadedPicks = await Promise.all(
      candidates.map(async (c) => {
        const [seriesLoaded, season] = await Promise.all([
          optionalProfileRead(loadSeriesOrNull(c.id)),
          optionalProfileRead(loadSeasonForWrite(c.id, 1)),
        ]);
        const series = seriesLoaded ?? c.listed;
        if (!series) {
          return null;
        }
        const first = season?.episodes[0];
        const facts: string[] = [];
        if (first?.runtime) {
          facts.push(formatRuntime(first.runtime) ?? '');
        }
        facts.push(heroSeasonsLabel(series));
        facts.push(c.sourceLabel);
        return {
          backdrop: series.backdropImage ?? '',
          backdropColor: knownColorOrEmpty(series.backdropColor),
          code: 'S01E01',
          episodeCount: series.numberOfEpisodes,
          episodeTitle: first?.title ?? series.title,
          facts: facts.filter(Boolean),
          logo: series.titleTreatmentImage ?? '',
          logoRatio: logoRatioOf(series),
          poster: series.posterImage ?? '',
          seriesId: series.id,
          slug: series.slug,
          sourceLabel: c.sourceLabel,
          title: series.title,
        };
      }),
    );
    borrowedPicks = loadedPicks.filter(
      (p): p is NonNullable<typeof p> => p !== null,
    );
  }

  // Almost done
  const almostDoneRaw = overview?.almostDone;
  const almostDoneItems = (almostDoneRaw?.items ?? []).map((item) => {
    const seg = seasonSegments(item);
    const fullTime = finishLabel(item.timeLeftMinutes);
    const shortTime = formatRuntime(item.timeLeftMinutes);
    return {
      backdropColor: '',
      code: item.code,
      episode: item.unwatchedEpisodes[0] ?? firstEpisodeOf(item),
      firstEpisodeNumber: firstEpisodeOf(item),
      poster: item.posterImage,
      season: item.season,
      seasonDone: seg.watched,
      seasonTotal: seg.total,
      seriesId: item.seriesId,
      slug: item.slug,
      timeLeftShort: shortTime,
      timeLeftText: fullTime,
      title: item.title,
      toGo: item.toGo,
    };
  });
  const closest = almostDoneRaw?.closest;
  const almostDoneClosestText = closest
    ? `Closest is ${closest.title}, ${closestLabel(closest.toGo)}.`
    : null;

  // Season ledger (top 4 shows, first expanded)
  const ledgerShows = (ledgerRaw?.shows ?? []).slice(0, 4);
  const activeLedger = ledgerShows[0]
    ? await buildLedgerAnswer(token, ledgerShows[0])
    : null;

  // Out now
  const outNowItems = (overview?.outNow ?? []).map((item) => {
    if (item.kind === 'episode') {
      return {
        airDate: item.airDate,
        backdropColor: '',
        cancelled: false,
        code:
          item.code ??
          `S${String(item.season).padStart(2, '0')}E${String(item.episode ?? 1).padStart(2, '0')}`,
        episode: item.episode ?? 1,
        footnote: null,
        kind: 'episode' as const,
        poster: item.posterImage,
        runtimeText: formatRuntime(item.runtimeMinutes),
        season: item.season,
        seriesId: item.seriesId,
        slug: item.slug,
        subtitle: item.airDate ? formatAirWeekdayDate(item.airDate, now) : '',
        title: item.title,
      };
    }
    const countText = plural(item.episodes ?? 0, 'episode');
    const rt = formatRuntime(item.runtimeMinutes);
    return {
      airDate: '',
      backdropColor: '',
      cancelled: item.cancelled === true,
      code: `S${String(item.season).padStart(2, '0')}`,
      episode: 1,
      footnote: rt ? `${countText} · ${rt}` : countText,
      kind: 'season-complete' as const,
      poster: item.posterImage,
      runtimeText: rt,
      season: item.season,
      seriesId: item.seriesId,
      slug: item.slug,
      subtitle: item.cancelled
        ? `Season ${item.season} complete · cancelled`
        : `Season ${item.season} complete`,
      title: item.title,
    };
  });
  const firstComingUp = overview?.comingUp[0];
  const nextComingUpText = firstComingUp
    ? `Next: ${firstComingUp.title}, ${formatAirWeekdayDate(firstComingUp.date, now)}`
    : null;

  // Catching up
  const catchingUpItems = (overview?.catchingUp ?? []).map((item) => {
    const plan = runPlan(item);
    const rv = runwayView(item);
    const firstChip = runChips(item)[0];
    return {
      backdropColor: '',
      chips: plan.chips.map((chip, idx) => ({
        code: chip.code,
        episode: chip.episode,
        label: chip.label,
        runtime: item.episodeRuntimes[idx] ?? null,
      })),
      nextCode: item.nextUp,
      nextSeasonChip: plan.next?.chip ?? null,
      nextTitle: '',
      overflowCount: plan.more.wide,
      poster: item.posterImage,
      runtimeText: formatRuntime(item.runtimeMinutes),
      runway: rv
        ? rv.kind === 'out'
          ? {
              date: rv.date,
              daysToGo: null,
              kind: 'out-now' as const,
              label: `${rv.chip} out now`,
            }
          : {
              date: rv.date,
              daysToGo:
                item.runway?.state === 'upcoming' ? item.runway.daysToGo : null,
              kind: 'upcoming' as const,
              label: rv.countdown,
            }
        : null,
      season: firstChip?.season ?? 1,
      seriesId: item.seriesId,
      slug: item.slug,
      title: item.title,
      waitingCount: item.waiting,
    };
  });

  // Coming up (tickets + later)
  const waitingFor = overview?.waitingFor ?? { items: [] };
  const heldLater = overview?.heldLater ?? [];
  const later = laterRows(waitingFor.items, heldLater, now).map((row) => ({
    backdropColor: '',
    date: row.date,
    daysToGo: Math.max(
      0,
      Math.round((Date.parse(row.date) - Date.parse(today)) / 86400000),
    ),
    kind: (row.tone === 'cyan' ? 'binge' : 'returning') as
      | 'binge'
      | 'returning',
    label: row.lead.text,
    poster: row.posterImage,
    progressFraction: row.at / 100,
    seriesId: row.seriesId,
    slug: row.slug,
    title: row.title,
  }));

  // From your circle picks
  const rawPicks = circleRaw?.picks ?? [];
  const circleSeries = await Promise.all(
    rawPicks.map((p) => optionalProfileRead(loadSeriesOrNull(p.show.id))),
  );
  const circlePicks = rawPicks.flatMap((pick, idx) => {
    const series = circleSeries[idx];
    if (!series) {
      return [];
    }
    return [
      {
        backdrop: series.backdropImage ?? '',
        backdropColor: knownColorOrEmpty(series.backdropColor),
        logo: series.titleTreatmentImage ?? '',
        logoRatio: logoRatioOf(series),
        people: pick.people.map((person) => ({
          level: person.level,
          sharedCount: 0,
          username: person.username,
        })),
        reason: pickReason(pick),
        seasonsEpisodes:
          seasonsAndEpisodes(series.numberOfSeasons, series.numberOfEpisodes) ??
          '',
        seriesId: series.id,
        slug: series.slug,
        title: series.title,
        year: showYears(series),
      },
    ];
  });

  // Pick one deck (watchlist >= 3 -> circle finished -> trending)
  const watchlistWithPoster = (watchlistRaw?.items ?? []).filter(
    (i) => i.posterImage,
  );
  let pickOne: OwnerOverview['pickOne'];
  if (watchlistWithPoster.length >= 3) {
    const series = await Promise.all(
      watchlistWithPoster.map((item, idx) =>
        idx < 8
          ? optionalProfileRead(loadSeriesOrNull(item.id))
          : Promise.resolve(null),
      ),
    );
    pickOne = {
      badge: null,
      cards: watchlistWithPoster.map((item, idx) => {
        const show = series[idx];
        const metaParts = [
          deckSeasonsLabel(item.facts?.seasonCount ?? 1, true),
          statusLabel({
            renewedSeason: item.facts?.renewedSeason,
            status: item.facts?.status ?? item.status,
          }),
        ].filter(Boolean);
        return {
          backdropColor: knownColorOrEmpty(show?.backdropColor),
          metaLine: metaParts.join(' · '),
          networkLogo: show?.network?.logo ?? null,
          networkName: show?.network?.name ?? null,
          onWatchlist: true,
          poster: item.posterImage,
          seriesId: item.id,
          slug: item.slug,
          title: item.title,
        };
      }),
      source: 'watchlist',
      watchlistCount: watchlistWithPoster.length,
    };
  } else {
    const taken = new Set<number>([
      ...borrowedIds,
      ...watchlistWithPoster.map((i) => i.id),
    ]);
    const circleFinished = (circleRaw?.picks ?? []).filter(
      (p) => p.kind === 'finished',
    );
    const circleLoaded = await Promise.all(
      circleFinished.map((p) =>
        optionalProfileRead(loadSeriesOrNull(p.show.id)),
      ),
    );
    const circleDeckRaw = circleLoaded
      .filter((s): s is TvSeries => Boolean(s?.posterImage))
      .map((s) => ({ card: cardOfSeries(s), series: s }));
    const borrowedCircle = borrowable(
      circleDeckRaw.map((entry) => entry.card),
      taken,
      ownerLibrary,
    ).slice(0, 8);

    if (borrowedCircle.length > 0) {
      const byId = new Map(circleDeckRaw.map((e) => [e.card.id, e.series]));
      pickOne = {
        badge: 'Finished by people you follow',
        cards: borrowedCircle.map((c) => ({
          backdropColor: knownColorOrEmpty(byId.get(c.id)?.backdropColor),
          metaLine: [c.seasons, c.status].filter(Boolean).join(' · '),
          networkLogo: c.provider?.logo ?? null,
          networkName: c.provider?.name ?? null,
          onWatchlist: false,
          poster: c.poster,
          seriesId: c.id,
          slug: c.slug,
          title: c.title,
        })),
        source: 'circle',
        watchlistCount: watchlistWithPoster.length,
      };
    } else {
      const trendingCards = (trendingRaw ?? [])
        .filter((s) => s.posterImage)
        .slice(0, 12);
      const borrowedTrending = borrowable(
        trendingCards,
        taken,
        ownerLibrary,
      ).slice(0, 8);
      pickOne = {
        badge: borrowedTrending.length > 0 ? 'Popular this week' : null,
        cards: borrowedTrending.map((show) => {
          const card = cardOfSeries(show);
          return {
            backdropColor: knownColorOrEmpty(show.backdropColor),
            metaLine: [card.seasons, card.status].filter(Boolean).join(' · '),
            networkLogo: card.provider?.logo ?? null,
            networkName: card.provider?.name ?? null,
            onWatchlist: false,
            poster: card.poster,
            seriesId: card.id,
            slug: card.slug,
            title: card.title,
          };
        }),
        source: borrowedTrending.length > 0 ? 'trending' : 'empty',
        watchlistCount: watchlistWithPoster.length,
      };
    }
  }

  // Get started (new account < 30d & < 3 steps done)
  let getStarted: OwnerOverview['getStarted'] = null;
  if (getStartedRaw && !isGetStartedDone(getStartedRaw)) {
    const [meUser, regionProviders] = await Promise.all([
      viewer.user(),
      // The save's own list, so every service shown can be saved
      optionalProfileRead(loadRegionProviders(region)),
    ]);
    const myProviderIds = new Set(
      (meUser?.watchProviders ?? []).map((p) => p.id),
    );
    const takenForSeen = new Set<number>([
      ...borrowedIds,
      ...(pickOne.source === 'watchlist'
        ? []
        : pickOne.cards.map((c) => c.seriesId)),
    ]);
    const seenShows = unseenShows(
      topRatedRaw ?? [],
      ownerLibrary,
      takenForSeen,
    );
    getStarted = {
      doneCount: getStartedRaw.doneCount,
      regionServices: streamingServices(regionProviders ?? [])
        .slice(0, 6)
        .map((p) => ({
          id: p.id,
          logo: p.logo,
          name: p.name,
          selected: myProviderIds.has(p.id),
        })),
      seenSuggestions: seenShows.map((s) => ({
        backdropColor: '',
        poster: s.posterImage,
        seriesId: s.id,
        slug: '',
        title: s.title,
      })),
      steps: STEP_ORDER.map((kind) => ({
        body: IOS_STEP_COPY[kind].body,
        done: getStartedRaw.steps[kind],
        kind,
        title: IOS_STEP_COPY[kind].title,
      })),
    };
  }

  // a lane whose read failed is null: its failed block, never an empty lane
  return {
    almostDone: overview && {
      closestText: almostDoneClosestText,
      items: almostDoneItems,
    },
    catchingUp: overview && {
      items: catchingUpItems,
    },
    circle: circleRaw && {
      followingCount: circleRaw.followingCount,
      picks: circlePicks,
    },
    comingUp: overview && {
      later,
      nothingAhead: nothingAhead(overview, waitingFor, heldLater),
      tickets: overview.comingUp.map(thisWeekItemOf),
    },
    getStarted,
    outNow: overview && {
      items: outNowItems,
      nextComingUpText,
    },
    paused: overview && {
      items: overview.paused.map((item) => ({
        backdropColor: '',
        code: item.lastWatchedCode,
        lastWatchedAt: item.lastWatchedAt,
        poster: item.posterImage,
        seriesId: item.seriesId,
        slug: item.slug,
        title: item.title,
      })),
    },
    pickOne,
    seasonLedger: ledgerRaw && {
      active: activeLedger,
      shows: ledgerShows.map((s) => ({
        openCount: s.missingCount,
        poster: s.posterImage,
        seriesId: s.seriesId,
        slug: s.slug,
        title: s.title,
      })),
    },
    setup,
    upNext: overview && {
      borrowedPicks,
      items: upNextItems,
    },
  };
}

async function buildVisitorOverview(
  viewer: ViewerContext,
  ownerId: string,
  ownerUsername: string,
  overview: Overview | null,
  viewerLibrary: LibraryIds | null,
): Promise<NonNullable<AppProfileOverview['visitor']>> {
  const [matchRaw, watchlistRaw, watchlistTotal] = await Promise.all([
    optionalProfileRead(
      apiFetch<TasteMatchResponse>('/user/:id/match', {
        accessToken: viewer.accessToken,
        params: { id: ownerId },
      }),
    ),
    optionalProfileRead(
      apiFetch<ListPage>('/user/:id/list/:list', {
        accessToken: viewer.accessToken,
        params: { id: ownerId, list: 'watchlist' },
        query: { limit: 5 },
      }),
    ),
    // the head says the shelf's total, as the web's and the Library's do
    optionalProfileRead(readCount(ownerId, 'watchlist')),
  ]);

  const upNext = overview?.upNext ?? [];
  const headItem = upNext[0];
  const headSeries = headItem
    ? await optionalProfileRead(loadSeriesOrNull(headItem.seriesId))
    : null;

  const watchingNow: NonNullable<AppProfileOverview['visitor']>['watchingNow'] =
    headItem
      ? {
          backdrop: headSeries?.backdropImage ?? '',
          backdropColor: knownColorOrEmpty(headSeries?.backdropColor),
          code: headItem.code,
          episodeTitle: headItem.episodeTitle ?? '',
          facts: headSeries
            ? visitorFacts(headSeries, headItem.runtime).map((f) => f.text)
            : [],
          isNewToYou:
            viewerLibrary !== null &&
            isNewToViewer(viewerLibrary, headItem.seriesId),
          logo: headSeries?.titleTreatmentImage ?? '',
          logoRatio: headSeries ? logoRatioOf(headSeries) : null,
          onWatchlist:
            viewerLibrary?.watchlist.includes(headItem.seriesId) ?? false,
          poster: headItem.posterImage,
          seriesId: headItem.seriesId,
          slug: headItem.slug,
          title: headItem.title,
        }
      : null;

  // Match card
  let matchBlock: NonNullable<AppProfileOverview['visitor']>['match'] = null;
  if (matchRaw) {
    const m = matchRaw.match;
    const hasLevel = m.level !== null && !m.notEnough;
    const named = m.sharedShows.slice(0, PROOF_SHOWS);
    const proofPartsArr: Array<{
      kind: 'series' | 'text';
      seriesId: number | null;
      text: string;
    }> = [];
    if (named.length === 0) {
      proofPartsArr.push({
        kind: 'text',
        seriesId: null,
        text: NO_SHARED_LINE,
      });
    } else {
      const { before, after } = proofParts(m);
      proofPartsArr.push({ kind: 'text', seriesId: null, text: before });
      named.forEach((show, idx) => {
        const sep = separatorBefore(idx, named.length);
        if (sep) {
          proofPartsArr.push({ kind: 'text', seriesId: null, text: sep });
        }
        proofPartsArr.push({
          kind: 'series',
          seriesId: show.id,
          text: show.title,
        });
      });
      proofPartsArr.push({ kind: 'text', seriesId: null, text: after });
    }

    matchBlock = {
      lead: compatibilityLead(ownerUsername, hasLevel),
      level: m.level,
      levelWord: m.level ? `${LEVELS[m.level].word}.` : null,
      newToYou: matchRaw.newToYou.slice(0, 6).map((show) => ({
        backdropColor: '',
        onWatchlist: viewerLibrary?.watchlist.includes(show.id) ?? false,
        poster: show.posterImage,
        seriesId: show.id,
        slug: show.slug,
        title: show.title,
      })),
      notEnough: m.notEnough,
      proofParts: proofPartsArr,
      sharedCount: m.sharedCount,
    };
  }

  // Both watch
  const sharedShows = matchRaw?.match.sharedShows ?? [];
  const bothWatch = {
    items: sharedShows.slice(0, 4).map((show) => {
      const nl = bothNextLabel(show.next);
      const fl = bothFactsLine(show);
      return {
        backdropColor: '',
        factsLine: [fl.year, fl.seasons, fl.genre].filter(Boolean).join(' · '),
        nextLabel: nl?.text ?? null,
        nextTone:
          nl?.tone === 'pink'
            ? ('pink' as const)
            : nl?.tone === 'cyan'
              ? ('cyan' as const)
              : ('default' as const),
        poster: show.posterImage,
        relationLine: bothRelationLine(show),
        seriesId: show.id,
        slug: show.slug,
        title: show.title,
      };
    }),
    sharedCount: matchRaw?.match.sharedCount ?? 0,
  };

  // Also watching
  const sharedIds = new Set(sharedShows.map((s) => s.id));
  const alsoItems = upNext
    .slice(1)
    .filter(
      (item) =>
        !sharedIds.has(item.seriesId) &&
        !(viewerLibrary?.inProgress.includes(item.seriesId) ?? false),
    )
    .slice(0, 2)
    .map((item) => ({
      backdropColor: '',
      canAddWatchlist: !(
        viewerLibrary?.watched.includes(item.seriesId) ?? false
      ),
      isNewToYou:
        viewerLibrary !== null && isNewToViewer(viewerLibrary, item.seriesId),
      lastWatchedAt: item.lastWatchedAt,
      lastWatchedCode: item.lastWatchedCode,
      onWatchlist: viewerLibrary?.watchlist.includes(item.seriesId) ?? false,
      poster: item.posterImage,
      seriesId: item.seriesId,
      slug: item.slug,
      title: item.title,
    }));

  // Taste split
  const splitItems = [];
  if (matchRaw?.split.theirs) {
    const row = theirRow(matchRaw.split.theirs, ownerUsername);
    if (row) {
      splitItems.push({
        genreName: row.genre,
        genreSlug: row.href.replace(/^\/genre\//, ''),
        ownerLabel: row.sides[0].name,
        theirCount: matchRaw.split.theirs.ownerCount,
        theirFraction: row.sides[0].share,
        yourCount: matchRaw.split.theirs.viewerCount,
        yourFraction: row.sides[1].share,
      });
    }
  }
  if (matchRaw?.split.yours) {
    const row = yourRow(matchRaw.split.yours, ownerUsername);
    if (row) {
      splitItems.push({
        genreName: row.genre,
        genreSlug: row.href.replace(/^\/genre\//, ''),
        ownerLabel: row.sides[0].name,
        theirCount: matchRaw.split.yours.ownerCount,
        theirFraction: row.sides[0].share,
        yourCount: matchRaw.split.yours.viewerCount,
        yourFraction: row.sides[1].share,
      });
    }
  }

  const watchlistItems = (watchlistRaw?.items ?? []).slice(0, 5);
  return {
    alsoWatching: { items: alsoItems },
    bothWatch,
    match: matchBlock,
    tasteSplit: { items: splitItems },
    watchingNow,
    watchlist: {
      count: shelfTotal(watchlistTotal, watchlistItems.length),
      posters: watchlistItems.map((i) => ({
        backdropColor: '',
        poster: i.posterImage,
        seriesId: i.id,
        slug: i.slug,
        title: i.title,
      })),
    },
  };
}
