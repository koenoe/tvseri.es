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
import { formatDuration, isIfYouLikedDay, plural } from '@tvseri.es/utils';

import type { ViewerContext } from '@/auth/viewerContext';
import { ticketText } from '@/components/ticket/ticketText';
import { loadUpNextArt } from '@/components/up-next/loadUpNextArt';
import { apiFetch } from '@/lib/api/client';
import { apiDate } from '@/lib/home/day';
import {
  becauseYouWatchedTitle,
  HOME_TITLE,
  moreGenreTitle,
} from '@/lib/home/homeCopy';
import {
  reasonLine as likedReasonLine,
  subline as likedSubline,
} from '@/lib/home/ifYouLikedCopy';
import { getHomeDay } from '@/lib/home/loaders';
import {
  becauseSubtitle,
  moreGenreLength,
  reasonLine,
  watchlistShareLine,
} from '@/lib/home/personalFormat';
import { ticketDate } from '@/lib/home/premiereFormat';
import { spotlightLineText } from '@/lib/home/spotlightLineText';
import { thisWeekOf } from '@/lib/home/thisWeek';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import { isGetStartedDone } from '@/lib/profile/getStartedDone';
import { isNewAccount } from '@/lib/profile/isNewAccount';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import { HISTORY_APPS_IN_PROSE } from '@/lib/watchSource/inProse';

import { factsOf, tile } from './homeTile';

const CONTINUE_LIMIT = 8;

const STEP_COPY = {
  alreadySeen: {
    body: 'Mark a few; they get the Watched label and shape the rows below.',
    number: 2,
    title: 'Series you’ve seen',
  },
  history: {
    body: `Connect ${HISTORY_APPS_IN_PROSE}, or import a CSV.`,
    number: 3,
    title: 'Your history',
  },
  services: {
    body: 'Netflix, Prime Video, Apple TV… so home shows what you can actually watch.',
    number: 1,
    title: 'Your services',
  },
} as const;

const STEP_ORDER = ['services', 'alreadySeen', 'history'] as const;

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
  const label = text.label ?? text.badge ?? '';
  return {
    airDate: item.date,
    backdrop: '',
    color: '',
    episode: item.episode,
    ...factsOf(...metaParts),
    isFinale: text.kind === 'finale',
    label,
    logo: '',
    logoRatio: null,
    poster: item.posterImage,
    season: item.season,
    seriesId: item.seriesId,
    title: item.title,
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
  const user = await viewer.user().catch(() => null);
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
      ? apiFetch('/me/get-started', {
          accessToken: viewer.accessToken,
          schema: GetStartedStatusSchema,
        }).catch(() => null)
      : Promise.resolve(null),
    apiFetch<Overview>('/me/overview', {
      accessToken: viewer.accessToken,
      query: { region },
    }).catch(() => null),
    apiFetch<BecauseYouWatched>('/me/home/because-you-watched', {
      accessToken: viewer.accessToken,
      query: { date: apiDate(day) },
    }).catch(() => null),
    apiFetch<MoreGenre>('/me/home/more-genre', {
      accessToken: viewer.accessToken,
    }).catch(() => null),
    isIfYouLikedDay(day)
      ? apiFetch<BecauseYouWatched>('/me/home/if-you-liked', {
          accessToken: viewer.accessToken,
          query: { date: apiDate(day) },
        }).catch(() => null)
      : Promise.resolve(null),
    fetchLibraryIds(viewer.accessToken).catch(() => null),
    apiFetch<SpotlightLines>('/me/home/spotlight-lines', {
      accessToken: viewer.accessToken,
    }).catch(() => null),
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
      return {
        airedCount: item.seasonDone ?? item.seasonWatched,
        backdrop: art?.backdropImage ?? '',
        backdropColor: index === 0 ? (firstSeries?.backdropColor ?? '') : '',
        code: item.code,
        episode: item.episode,
        episodeTitle: item.episodeTitle ?? '',
        lastWatchedAt: item.lastWatchedAt,
        logo: art?.titleTreatmentImage ?? '',
        logoRatio: null,
        nextAirDate: item.nextToAir?.airDate ?? '',
        poster: item.posterImage,
        runtime: item.runtime ?? 0,
        season: item.season,
        seriesId: item.seriesId,
        slug: item.slug,
        still: '',
        title: item.title,
        totalCount: item.seasonTotal,
        watchedCount: item.seasonWatched,
      };
    });
    continueWatching = { count: upNextAll.length, items };
  }

  const thisWeek = thisWeekOf(overviewRaw?.comingUp ?? []).map(thisWeekItemOf);

  const becauseYouWatched: AppHomeMe['becauseYouWatched'] =
    becauseRaw?.source && becauseRaw.items.length > 0
      ? {
          items: becauseRaw.items.map(({ reason, series }) =>
            tile(series, {
              line: reasonLine(reason, becauseRaw.source?.title ?? ''),
            }),
          ),
          sourceTitle: becauseRaw.source.title,
          subtitle: becauseSubtitle(becauseRaw.source.from),
          title: becauseYouWatchedTitle(becauseRaw.source.title),
        }
      : null;

  const moreGenre: AppHomeMe['moreGenre'] =
    moreGenreRaw?.genre && moreGenreRaw.items.length > 0
      ? {
          genreName: moreGenreRaw.genre.name,
          items: moreGenreRaw.items.map((series) => {
            const length = moreGenreLength(series);
            const parts: Array<
              readonly ['date' | 'seasons' | 'genres', string]
            > = [];
            if (length.year) {
              parts.push(['date', String(length.year)]);
            }
            if (length.episodes > 0) {
              parts.push(['seasons', plural(length.episodes, 'episode')]);
            }
            const lengthLine =
              length.minutes && length.minutes > 0
                ? formatDuration(length.minutes)
                : '';
            return tile(series, {
              ...factsOf(...parts),
              line: lengthLine,
            });
          }),
          subtitle: watchlistShareLine(
            moreGenreRaw.share,
            moreGenreRaw.genre.name,
          ),
          title: moreGenreTitle(moreGenreRaw.genre.name),
        }
      : null;

  const likedItems = ifYouLikedRaw?.items.slice(0, 4) ?? [];
  const ifYouLiked: AppHomeMe['ifYouLiked'] =
    ifYouLikedRaw?.source && likedItems.length > 0
      ? {
          items: likedItems.map((item) => ({
            id: item.series.id,
            poster: item.series.posterImage,
            reason: likedReasonLine(item)?.text ?? '',
            title: item.series.title,
            year: item.series.releaseYear,
          })),
          source: {
            from:
              ifYouLikedRaw.source.from === 'favorite'
                ? 'In your favourites'
                : 'You finished it',
            id: ifYouLikedRaw.source.series.id,
            poster: ifYouLikedRaw.source.series.posterImage,
            title: ifYouLikedRaw.source.title,
          },
          subline: likedSubline(likedItems),
          title: `${HOME_TITLE['if-you-liked']} ${ifYouLikedRaw.source.title}`,
        }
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
  const hiddenSet = new Set<number>([
    ...watchedIds,
    ...watchlistIds,
    ...(library?.inProgress ?? []),
    ...(library?.stopped ?? []),
  ]);

  return {
    becauseYouWatched,
    continueWatching,
    day,
    getStarted,
    hiddenIds: [...hiddenSet],
    ifYouLiked,
    moreGenre,
    spotlightLines,
    thisWeek,
    versusLine: 'Both new to you. Which first?',
    watchedIds,
    watchlistIds,
  };
}
