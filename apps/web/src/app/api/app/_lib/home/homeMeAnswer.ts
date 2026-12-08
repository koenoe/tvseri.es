import 'server-only';

import {
  type AppHomeMe,
  type BecauseYouWatched,
  type ComingUpItem,
  type GetStartedStatus,
  GetStartedStatusSchema,
  type MoreGenre,
  type Overview,
  type SpotlightLines,
} from '@tvseri.es/schemas';
import { formatRuntime, isIfYouLikedDay, plural } from '@tvseri.es/utils';

import { isAccountGone } from '@/auth/me';
import type { ViewerContext } from '@/auth/viewerContext';
import { ticketText } from '@/components/ticket/ticketText';
import { loadUpNextArt } from '@/components/up-next/loadUpNextArt';
import { airedPercent } from '@/components/up-next/upNextCopy';
import { ApiError, apiFetch } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { getOwnPaths } from '@/lib/home/connectedByData';
import { apiDate } from '@/lib/home/day';
import { STEP_COPY, STEP_ORDER } from '@/lib/home/getStartedCopy';
import {
  becauseYouWatchedTitle,
  HOME_TITLE,
  moreGenreTitle,
} from '@/lib/home/homeCopy';
import {
  reasonLine as likedReasonLine,
  subline as likedSubline,
} from '@/lib/home/ifYouLikedCopy';
import { getHomeDay, homeSources } from '@/lib/home/loaders';
import {
  becauseSubtitle,
  moreGenreLength,
  reasonLine,
  watchlistShareLine,
} from '@/lib/home/personalFormat';
import { ticketDate } from '@/lib/home/premiereFormat';
import { planHome } from '@/lib/home/rows';
import { showSeasons, showYears } from '@/lib/home/showFacts';
import { spotlightLineText } from '@/lib/home/spotlightLineText';
import { thisWeekOf } from '@/lib/home/thisWeek';
import { VERSUS_LINE } from '@/lib/home/versusCopy';
import { startOf } from '@/lib/home/viewerPaths';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import { isGetStartedDone } from '@/lib/profile/getStartedDone';
import { isNewAccount } from '@/lib/profile/isNewAccount';
import { bingeRowFact } from '@/lib/profile/upNextWait';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import {
  getShowSummaries,
  type ShowSummary,
  summaryIds,
} from '@/lib/series/summaries';

import { connectedByOf } from './homeMoments';
import { pickTile } from './homeSections';
import { factsOf, tile } from './homeTile';

const CONTINUE_LIMIT = 8;

function optional<T>(read: Promise<T>): Promise<T | null> {
  return read.catch((error: unknown) => {
    if (
      isAccountGone(error) ||
      (error instanceof ApiError && error.status === 401)
    ) {
      throw error;
    }
    return null;
  });
}

function getStartedOf(
  status: GetStartedStatus | null,
): AppHomeMe['getStarted'] {
  if (!status || isGetStartedDone(status)) {
    return null;
  }
  return {
    count: `${status.doneCount} of 3`,
    doneCount: status.doneCount,
    steps: STEP_ORDER.map((kind) => ({
      ...STEP_COPY[kind],
      done: status.steps[kind],
      kind,
    })),
  };
}

function thisWeekItemOf(item: ComingUpItem): AppHomeMe['thisWeek'][number] {
  const text = ticketText(item);
  const metaParts: Array<readonly ['date' | 'seasons' | 'genres', string]> = [
    ['date', ticketDate(item.date)],
  ];
  if (text.note) {
    metaParts.push(['seasons', text.note]);
  }
  const label = text.label ?? '';
  return {
    airDate: item.date,
    backdrop: '',
    code: text.badge,
    color: '',
    episode: item.episode,
    ...factsOf(...metaParts),
    isFinale: text.kind === 'finale',
    kind: text.kind,
    label,
    logo: '',
    logoRatio: null,
    note: text.note,
    onWatchlist: item.onWatchlist,
    poster: item.posterImage,
    provider: item.provider
      ? { logo: item.provider.logoImage, name: item.provider.name }
      : null,
    season: item.season,
    seriesId: item.seriesId,
    title: item.title,
    waiting: item.waiting !== undefined,
  };
}

/**
 * Signed-in Home overlay (`GET /api/app/home/me`): runs the web's personal
 * Home reads in parallel and answers with words and IDs ready to weave into
 * the shared Home feed. Individual section failures degrade cleanly to null/[].
 */
export async function answerHomeMe(
  viewer: ViewerContext,
  fallbackRegion: string,
): Promise<AppHomeMe> {
  const day = await getHomeDay();
  const user = await viewer.user();
  const region = user?.country || fallbackRegion;
  const checkGetStarted =
    user !== null && isNewAccount(user.createdAt, Date.now());

  const [
    getStartedRaw,
    overviewRaw,
    becauseRaw,
    moreGenreRaw,
    ifYouLikedRaw,
    library,
    spotlightRaw,
  ] = await Promise.all([
    checkGetStarted
      ? optional(
          apiFetch('/me/get-started', {
            accessToken: viewer.accessToken,
            schema: GetStartedStatusSchema,
          }),
        )
      : Promise.resolve(null),
    optional(
      apiFetch<Overview>('/me/overview', {
        accessToken: viewer.accessToken,
        query: { region },
      }),
    ),
    optional(
      apiFetch<BecauseYouWatched>('/me/home/because-you-watched', {
        accessToken: viewer.accessToken,
        query: { date: apiDate(day) },
      }),
    ),
    optional(
      apiFetch<MoreGenre>('/me/home/more-genre', {
        accessToken: viewer.accessToken,
      }),
    ),
    isIfYouLikedDay(day)
      ? optional(
          apiFetch<BecauseYouWatched>('/me/home/if-you-liked', {
            accessToken: viewer.accessToken,
            query: { date: apiDate(day) },
          }),
        )
      : Promise.resolve(null),
    fetchLibraryIds(viewer.accessToken),
    optional(
      apiFetch<SpotlightLines>('/me/home/spotlight-lines', {
        accessToken: viewer.accessToken,
      }),
    ),
  ]);

  const getStarted = getStartedOf(getStartedRaw);

  let continueWatching: AppHomeMe['continueWatching'] = null;
  const upNextAll = overviewRaw?.upNext ?? [];
  const upNextItems = upNextAll.slice(0, CONTINUE_LIMIT);
  if (!getStarted && upNextItems.length > 0) {
    const headId = upNextItems[0]?.seriesId;
    const secondId = upNextItems[1]?.seriesId;
    const [firstArt, secondArt, firstSeries] = await Promise.all([
      loadUpNextArt(headId).catch(() => null),
      loadUpNextArt(secondId).catch(() => null),
      headId
        ? loadSeriesOrNull(headId).catch(() => null)
        : Promise.resolve(null),
    ]);
    const items = upNextItems.map((item, index) => {
      const art = index === 0 ? firstArt : index === 1 ? secondArt : null;
      const done = item.seasonDone ?? item.seasonWatched;
      return {
        airDate: item.airDate ?? '',
        airedCount: done,
        airedPercent: airedPercent(item),
        allOutOn: item.allOutOn ?? null,
        backdrop: art?.backdropImage ?? '',
        backdropColor: index === 0 ? (firstSeries?.backdropColor ?? '') : '',
        code: item.code,
        dripFact: bingeRowFact(item),
        episode: item.episode,
        episodeTitle: item.episodeTitle ?? '',
        hasMoreAiredSeasons:
          (item.allOutSeasons ?? []).some((s) => s > item.season) ||
          (item.nextToAir !== null && item.nextToAir.season > item.season),
        isLatest: item.isLatest,
        lastWatchedAt: item.lastWatchedAt,
        lastWatchedCode: item.lastWatchedCode,
        logo: art?.titleTreatmentImage ?? '',
        logoRatio: null,
        nextAirDate: item.nextToAir?.airDate ?? '',
        nextSeasonTba: item.nextSeasonTba,
        nextToAir: item.nextToAir
          ? {
              airDate: item.nextToAir.airDate,
              episode: item.nextToAir.episode,
              season: item.nextToAir.season,
            }
          : null,
        poster: item.posterImage,
        runtime: item.runtime ?? 0,
        season: item.season,
        seasonDone: done,
        seasonFinale: item.seasonFinale,
        seriesId: item.seriesId,
        slug: item.slug,
        still: '',
        timeLeftMinutes: item.timeLeftMinutes,
        title: item.title,
        totalCount: item.seasonTotal,
        toWatch: item.toWatch,
        watchedCount: item.seasonWatched,
      };
    });
    continueWatching = { count: upNextAll.length, items };
  }

  const thisWeek = thisWeekOf(overviewRaw?.comingUp ?? []).map(thisWeekItemOf);

  const shared = homeSources(day);
  const ownPaths = optional(
    shared.toy.then((toy) =>
      !isUnavailable(toy) && toy?.kind === 'connected-by'
        ? getOwnPaths(
            library,
            day,
            toy.paths[0] ? startOf(toy.paths[0])?.id : undefined,
          )
        : [],
    ),
  ).then((paths) => paths ?? []);

  const plan = planHome(shared, {
    becauseYouWatched: Promise.resolve(
      becauseRaw ?? { items: [], source: null },
    ),
    continueWatching: Promise.resolve(
      !getStarted ? upNextItems.map((item) => item.seriesId) : [],
    ),
    ifYouLiked: isIfYouLikedDay(day) ? Promise.resolve(ifYouLikedRaw) : null,
    library: Promise.resolve(library),
    moreGenre: Promise.resolve(
      moreGenreRaw ?? {
        genre: null,
        items: [],
        share: { matching: 0, sampled: 0 },
      },
    ),
    ownPaths,
    thisWeek: Promise.resolve(thisWeek.map((item) => item.seriesId)),
  });

  const [plannedBecause, plannedToySlot, plannedMoreGenre, plannedPick] =
    await Promise.all([
      plan.becauseYouWatched.catch(() => null),
      plan.toy.catch(() => null),
      plan.moreGenre.catch(() => null),
      plan.pick.catch(() => null),
    ]);

  const plannedLiked =
    !isUnavailable(plannedToySlot) && plannedToySlot?.kind === 'if-you-liked'
      ? plannedToySlot.data
      : null;

  const connectedBy: AppHomeMe['connectedBy'] =
    !isUnavailable(plannedToySlot) &&
    plannedToySlot?.kind === 'toy' &&
    plannedToySlot.toy.kind === 'connected-by'
      ? connectedByOf(plannedToySlot.toy.paths)
      : null;

  const becauseYouWatched: AppHomeMe['becauseYouWatched'] =
    plannedBecause?.source && plannedBecause.items.length > 0
      ? {
          items: plannedBecause.items.slice(0, 20).map(({ reason, series }) => {
            const text = reasonLine(reason, plannedBecause.source?.title ?? '');
            return tile(series, {
              ...factsOf([reason.kind, text]),
              line: text,
            });
          }),
          sourceTitle: plannedBecause.source.title,
          subtitle: becauseSubtitle(plannedBecause.source.from),
          title: becauseYouWatchedTitle(plannedBecause.source.title),
        }
      : null;

  let moreGenreSummaries: Readonly<Record<number, ShowSummary>> = {};
  const moreGenreSlice = plannedMoreGenre?.items.slice(0, 20) ?? [];
  if (plannedMoreGenre?.genre && moreGenreSlice.length > 0) {
    const rawSummaries = await optional(
      getShowSummaries(summaryIds(moreGenreSlice.map((show) => show.id))),
    );
    if (rawSummaries && !isUnavailable(rawSummaries)) {
      moreGenreSummaries = rawSummaries;
    }
  }

  const moreGenre: AppHomeMe['moreGenre'] =
    plannedMoreGenre?.genre && moreGenreSlice.length > 0
      ? {
          genreName: plannedMoreGenre.genre.name,
          items: moreGenreSlice.map((series) => {
            const length = moreGenreLength(
              series,
              moreGenreSummaries[series.id],
            );
            const parts: Array<
              readonly ['date' | 'seasons' | 'genres', string]
            > = [];
            if (length.episodes > 0) {
              parts.push(['seasons', plural(length.episodes, 'episode')]);
            }
            if (length.year) {
              parts.push(['date', String(length.year)]);
            }
            const lengthLine = formatRuntime(length.minutes) ?? '';
            return tile(series, {
              ...factsOf(...parts),
              line: lengthLine,
            });
          }),
          subtitle: watchlistShareLine(
            plannedMoreGenre.share,
            plannedMoreGenre.genre.name,
          ),
          title: moreGenreTitle(plannedMoreGenre.genre.name),
        }
      : null;

  const likedItems = plannedLiked?.items.slice(0, 4) ?? [];
  const ifYouLiked: AppHomeMe['ifYouLiked'] =
    plannedLiked?.source && likedItems.length > 0
      ? {
          items: likedItems.map((item) => {
            const line = likedReasonLine(item);
            return {
              id: item.series.id,
              poster: item.series.posterImage,
              reason: line?.text ?? '',
              reasonKind: line?.kind ?? null,
              title: item.series.title,
              year: item.series.releaseYear,
            };
          }),
          source: {
            from:
              plannedLiked.source.from === 'favorite'
                ? 'In your favourites'
                : 'You finished it',
            fromKind: plannedLiked.source.from,
            id: plannedLiked.source.series.id,
            meta: factsOf(
              ['date', showYears(plannedLiked.source.series)],
              ['seasons', showSeasons(plannedLiked.source.series)],
            ).meta,
            poster: plannedLiked.source.series.posterImage,
            title: plannedLiked.source.title,
          },
          subline: likedSubline(likedItems),
          title: `${HOME_TITLE['if-you-liked']} ${plannedLiked.source.title}`,
        }
      : null;

  const pickOne: AppHomeMe['pickOne'] =
    plannedPick && !isUnavailable(plannedPick) && plannedPick.length > 0
      ? plannedPick.map((series) => pickTile(series, day))
      : null;

  const spotlightLines: Record<string, string> = {};
  if (spotlightRaw?.lines) {
    for (const [id, line] of Object.entries(spotlightRaw.lines)) {
      if (line) {
        spotlightLines[id] = spotlightLineText(line);
      }
    }
  }

  const watchedIds = [...(library?.watched ?? [])];
  const watchlistIds = [...(library?.watchlist ?? [])];
  const inProgressIds = [...(library?.inProgress ?? [])];
  const hiddenSet = new Set<number>([
    ...watchedIds,
    ...watchlistIds,
    ...inProgressIds,
    ...(library?.stopped ?? []),
  ]);

  return {
    becauseYouWatched,
    connectedBy,
    continueWatching,
    day,
    getStarted,
    hiddenIds: [...hiddenSet],
    ifYouLiked,
    inProgressIds,
    moreGenre,
    pickOne,
    spotlightLines,
    thisWeek,
    versusLine: VERSUS_LINE.signedIn,
    watchedIds,
    watchlistIds,
  };
}
