import 'server-only';

import {
  type AppHomeMe,
  type BecauseYouWatched,
  type GetStartedStatus,
  GetStartedStatusSchema,
  type MoreGenre,
  type Overview,
  SetupStatusSchema,
  type SpotlightLines,
} from '@tvseri.es/schemas';
import { formatRuntime, isIfYouLikedDay, plural } from '@tvseri.es/utils';

import type { ViewerContext } from '@/auth/viewerContext';
import { loadUpNextArt } from '@/components/up-next/loadUpNextArt';
import { apiFetch } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { getOwnPaths } from '@/lib/home/connectedByData';
import { apiDate } from '@/lib/home/day';
import { STEP_ORDER, stepCopyFor } from '@/lib/home/getStartedCopy';
import { getHomeConnections } from '@/lib/home/homeConnections';

const IOS_STEP_COPY = stepCopyFor('ios');

import {
  becauseYouWatchedTitle,
  HOME_SUBTITLE,
  HOME_TITLE,
  moreGenreTitle,
} from '@/lib/home/homeCopy';
import {
  reasonLine as likedReasonLine,
  subline as likedSubline,
} from '@/lib/home/ifYouLikedCopy';
import laneCount from '@/lib/home/laneCount';
import { getHomeDay, homeSources } from '@/lib/home/loaders';
import { resolveHome } from '@/lib/home/order';
import {
  becauseSubtitle,
  moreGenreLength,
  reasonLine,
  watchlistShareLine,
} from '@/lib/home/personalFormat';
import { planHome } from '@/lib/home/rows';
import { showSeasons, showYears } from '@/lib/home/showFacts';
import { spotlightLineText } from '@/lib/home/spotlightLineText';
import { planSyncNote } from '@/lib/home/syncNote';
import { thisWeekOf } from '@/lib/home/thisWeek';
import { VERSUS_LINE } from '@/lib/home/versusCopy';
import { startOf } from '@/lib/home/viewerPaths';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import { isGetStartedDone } from '@/lib/profile/getStartedDone';
import { isNewAccount } from '@/lib/profile/isNewAccount';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import {
  getShowSummaries,
  type ShowSummary,
  summaryIds,
} from '@/lib/series/summaries';
import { resolveSetupAnswer } from '@/lib/welcome/setupPreview';

import { optionalProfileRead } from '../profile/profileUser';
import { connectedByOf } from './homeMoments';
import { appSections, pickTile } from './homeSections';
import { appSyncNoteOf } from './homeSyncNote';
import { factsOf, tile } from './homeTile';
import { continueItemOf, thisWeekItemOf } from './itemMappers';

const CONTINUE_LIMIT = 8;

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
      ...IOS_STEP_COPY[kind],
      done: status.steps[kind],
      kind,
    })),
  };
}

/**
 * Signed-in Home overlay (`GET /api/app/home/me`): runs the web's personal
 * Home reads in parallel and answers with words and IDs ready to weave into
 * the shared Home feed. Continue watching and This week say when their read
 * failed; the other rows are left out.
 */
export async function answerHomeMe(
  viewer: ViewerContext,
  fallbackRegion: string,
): Promise<AppHomeMe> {
  const day = await getHomeDay();
  const now = Date.now();
  const user = await viewer.user();
  const region = user?.country || fallbackRegion;
  const checkGetStarted =
    user !== null && isNewAccount(user.createdAt, Date.now());

  const [
    getStartedRaw,
    setup,
    overviewRaw,
    becauseRaw,
    moreGenreRaw,
    ifYouLikedRaw,
    library,
    spotlightRaw,
    connections,
  ] = await Promise.all([
    checkGetStarted
      ? optionalProfileRead(
          apiFetch('/me/get-started', {
            accessToken: viewer.accessToken,
            schema: GetStartedStatusSchema,
          }),
        )
      : Promise.resolve(null),
    optionalProfileRead(
      apiFetch('/me/setup', {
        accessToken: viewer.accessToken,
        schema: SetupStatusSchema,
      }),
    ).then((status) =>
      resolveSetupAnswer(status, {
        handle: user?.username ?? null,
        picked: user?.watchProviders ?? [],
        region,
      }),
    ),
    optionalProfileRead(
      apiFetch<Overview>('/me/overview', {
        accessToken: viewer.accessToken,
        query: { region },
      }),
    ),
    optionalProfileRead(
      apiFetch<BecauseYouWatched>('/me/home/because-you-watched', {
        accessToken: viewer.accessToken,
        query: { date: apiDate(day) },
      }),
    ),
    optionalProfileRead(
      apiFetch<MoreGenre>('/me/home/more-genre', {
        accessToken: viewer.accessToken,
      }),
    ),
    isIfYouLikedDay(day)
      ? optionalProfileRead(
          apiFetch<BecauseYouWatched>('/me/home/if-you-liked', {
            accessToken: viewer.accessToken,
            query: { date: apiDate(day) },
          }),
        )
      : Promise.resolve(null),
    fetchLibraryIds(viewer.accessToken),
    optionalProfileRead(
      apiFetch<SpotlightLines>('/me/home/spotlight-lines', {
        accessToken: viewer.accessToken,
      }),
    ),
    // null on failure: the note is secondary, as on the web's Home
    getHomeConnections(viewer.accessToken),
  ]);

  // Only builds from before the welcome draw `getStarted`, and they draw it
  // in Continue watching's place on their own; builds that draw `setup`
  // ignore it and show Continue watching, so the row is always answered
  const getStarted = getStartedOf(getStartedRaw);

  let continueWatching: AppHomeMe['continueWatching'] = null;
  const upNextAll = overviewRaw?.upNext ?? [];
  const upNextItems = upNextAll.slice(0, CONTINUE_LIMIT);
  if (upNextItems.length > 0) {
    const headId = upNextItems[0]?.seriesId;
    const secondId = upNextItems[1]?.seriesId;
    const [firstArt, secondArt, firstSeries] = await Promise.all([
      loadUpNextArt(headId).catch(() => null),
      loadUpNextArt(secondId).catch(() => null),
      headId
        ? loadSeriesOrNull(headId).catch(() => null)
        : Promise.resolve(null),
    ]);
    const items = upNextItems.map((item, index) =>
      continueItemOf(
        item,
        now,
        index === 0 ? firstArt : index === 1 ? secondArt : null,
        index === 0 ? (firstSeries?.backdropColor ?? '') : '',
      ),
    );
    continueWatching = {
      count: upNextAll.length,
      items,
      laneCount: laneCount(upNextAll.length),
    };
  }

  const syncNote =
    connections && user
      ? planSyncNote({
          connections,
          now,
          providers: user.watchProviders,
          username: user.username,
        })
      : null;

  const thisWeek = thisWeekOf(overviewRaw?.comingUp ?? []).map(thisWeekItemOf);
  // a failed read fails its row in place, as the web's slots do; when Get
  // started has the slot, a Continue watching failure is nobody's
  const thisWeekFailed = overviewRaw === null;
  const continueWatchingFailed = thisWeekFailed && getStarted === null;

  const shared = homeSources(day);
  const ownPaths = optionalProfileRead(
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
    continueWatching: Promise.resolve(upNextItems.map((item) => item.seriesId)),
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

  const [
    plannedBecause,
    plannedToySlot,
    plannedMoreGenre,
    plannedPick,
    planned,
  ] = await Promise.all([
    plan.becauseYouWatched.catch(() => null),
    plan.toy.catch(() => null),
    plan.moreGenre.catch(() => null),
    plan.pick.catch(() => null),
    // the shared rows as this viewer's plan draws them, as `/home` words them
    resolveHome(plan),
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
    const rawSummaries = await optionalProfileRead(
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
  const startedIds = [
    ...new Set([
      ...watchedIds,
      ...inProgressIds,
      ...(library?.started ?? []),
      ...(library?.stopped ?? []),
    ]),
  ].sort((a, b) => a - b);

  return {
    becauseYouWatched,
    connectedBy,
    continueWatching,
    continueWatchingFailed,
    day,
    getStarted,
    hiddenIds: [...hiddenSet],
    ifYouLiked,
    inProgressIds,
    moreGenre,
    pickOne,
    sections: [...appSections(planned, day, true)],
    setup,
    spotlightLines,
    startedIds,
    syncNote: syncNote ? appSyncNoteOf(syncNote) : null,
    thisWeek,
    thisWeekFailed,
    thisWeekHead: {
      subtitle: HOME_SUBTITLE['this-week'],
      title: HOME_TITLE['this-week'],
    },
    upToDateIds: [...(library?.upToDate ?? [])],
    versusLine: VERSUS_LINE.signedIn,
    watchedIds,
    watchlistIds,
  };
}
