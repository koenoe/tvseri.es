import 'server-only';

import {
  type AppProfileBulkInput,
  type AppProfileBulkResult,
  type AppProfileLibrary,
  type BulkLibraryOp,
  type LibraryShelf,
  LibraryShelfSchema,
  type LibrarySummary,
  type ListItemWithFacts,
  type Overview,
  type TvSeries,
  type WatchingFilter,
} from '@tvseri.es/schemas';
import { knownColorOrEmpty } from '@tvseri.es/utils';
import * as v from 'valibot';
import { isAccountGone } from '@/auth/me';
import type { ViewerContext } from '@/auth/viewerContext';
import { isNoProfile } from '@/lib/actions/noProfile';
import { ApiError, apiFetch } from '@/lib/api/client';
import { earlierLabel } from '@/lib/library/earlierLabel';
import {
  hasSeriesUnderway,
  OWNER_EMPTY_COPY,
  SHELVES_COPY,
  seenOnlyLine,
  sortLabel,
  sortsOf,
  visitorDescription,
  visitorEmptyTitle,
  watchlistEmptyCopy,
} from '@/lib/library/shelfCopy';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import { writeMarks } from '@/lib/marking/server/write';
import { readCount } from '@/lib/profile/counts';
import { RELATION_LABEL, relationOf } from '@/lib/profile/relation';
import { isShelfNotFound, loadShelfPage } from '@/lib/profile/shelfPage';
import { defaultShelf, parseShelfQuery } from '@/lib/profile/shelfQuery';

import { AppNotFound } from '../appRoute';
import {
  optionalProfileRead,
  readTrendingOrNull,
  requireAppProfile,
} from './profileUser';

function toCounts(summary: LibrarySummary['counts']) {
  return {
    all: summary.all,
    favourites: summary.favourites,
    finished: summary.finished,
    stopped: summary.stopped,
    upToDate: summary['up-to-date'] ?? 0,
    watching: summary.watching,
    watchlist: summary.watchlist,
  };
}

/** `GET /api/app/u/[username]/library` */
export async function answerProfileLibrary(
  viewer: ViewerContext,
  username: string,
  searchParams: URLSearchParams,
): Promise<AppProfileLibrary> {
  const resolved = await requireAppProfile(viewer, username);
  const { isOwner, user } = resolved;
  const token = viewer.accessToken;

  const [summaryRaw, countsEpisodesRaw, countsFinishedRaw, viewerLibrary] =
    await Promise.all([
      apiFetch<LibrarySummary>('/user/:id/library', {
        accessToken: token,
        params: { id: user.id },
      }),
      optionalProfileRead(readCount(user.id, 'episodes')),
      optionalProfileRead(readCount(user.id, 'finished')),
      isOwner
        ? Promise.resolve(null)
        : optionalProfileRead(fetchLibraryIds(token)),
    ]);

  const rawCounts = summaryRaw.counts;
  const fallbackDefault = defaultShelf(
    isOwner ? 'owner' : 'visitor',
    rawCounts,
  );

  const rawShelfParam = searchParams.get('shelf');
  if (rawShelfParam !== null && !v.is(LibraryShelfSchema, rawShelfParam)) {
    throw new AppNotFound();
  }
  const shelf: LibraryShelf = rawShelfParam
    ? (rawShelfParam as LibraryShelf)
    : fallbackDefault;

  const parsedQuery = parseShelfQuery(
    {
      filter: searchParams.get('filter') ?? undefined,
      from: searchParams.get('from') ?? undefined,
      q: searchParams.get('q') ?? undefined,
      sort: searchParams.get('sort') ?? undefined,
      with: searchParams.get('with') ?? undefined,
    },
    shelf,
    isOwner ? 'owner' : 'visitor',
  );

  const cursor = searchParams.get('cursor') ?? undefined;
  const before = searchParams.get('before') ?? undefined;

  let page: Awaited<ReturnType<typeof loadShelfPage>>;
  try {
    page = await loadShelfPage(
      { accessToken: token, userId: user.id },
      parsedQuery,
      { before, cursor },
    );
  } catch (error) {
    if (
      isAccountGone(error) ||
      (error instanceof ApiError && error.status === 401)
    ) {
      throw error;
    }
    if (isShelfNotFound(error)) {
      throw new AppNotFound();
    }
    throw error;
  }

  const shelfCopy = SHELVES_COPY[shelf];
  const filter: WatchingFilter | null =
    shelf === 'watching' ? parsedQuery.filter : null;
  const availableSorts = sortsOf(shelf, filter);

  const items: AppProfileLibrary['items'] = page.items.map((tile) => {
    let visitorRelation: AppProfileLibrary['items'][number]['visitorRelation'] =
      null;
    if (!isOwner && viewerLibrary) {
      const rel = relationOf(viewerLibrary, tile.id, {
        ownerFavourite: tile.on.favourite,
        ownerStopped: tile.on.stopped,
      });
      visitorRelation = {
        canAddWatchlist: rel === 'new',
        kind: rel,
        label: RELATION_LABEL[rel],
        onWatchlist: viewerLibrary.watchlist.includes(tile.id),
      };
    }
    return {
      addedAt: tile.addedAt,
      airing: tile.airing === true,
      code: tile.code,
      hasAired: tile.hasAired,
      heart: tile.heart,
      historySeason: tile.historySeason,
      id: tile.id,
      initial: tile.initial,
      line: tile.line,
      meta: tile.meta.map((fact) => ({
        bare: fact.bare === true,
        kind: fact.kind,
        narrowText: fact.narrow?.text ?? null,
        text: fact.text,
      })),
      poster: tile.posterImage,
      slug: tile.slug,
      snoozedUntil: tile.snoozedUntil ?? null,
      title: tile.title,
      undated: tile.undated,
      visitorRelation,
    };
  });

  // Day 0 undated finished line vs normal shelf description
  const allUndatedFinished =
    isOwner &&
    shelf === 'finished' &&
    items.length > 0 &&
    items.every((item) => item.undated) &&
    !parsedQuery.q;
  const description = !isOwner
    ? visitorDescription(shelf, user.username)
    : allUndatedFinished
      ? seenOnlyLine(items.length)
      : shelfCopy.description;

  // Empty state + suggestions
  let empty: AppProfileLibrary['empty'] = null;
  const isFiltered = Boolean(
    parsedQuery.q || parsedQuery.filter || parsedQuery.with,
  );
  if (page.total === 0) {
    if (isFiltered) {
      empty = {
        body: '',
        suggestions: [],
        suggestionsKind: null,
        title: parsedQuery.q
          ? `Nothing in ${shelfCopy.label} starts with “${parsedQuery.q}”.`
          : 'Nothing here with this filter.',
      };
    } else if (!isOwner) {
      empty = {
        body: '',
        suggestions: [],
        suggestionsKind: null,
        title: visitorEmptyTitle(shelf, user.username),
      };
    } else {
      const ownerEmpty =
        shelf === 'watchlist'
          ? watchlistEmptyCopy(
              hasSeriesUnderway({
                upToDate: rawCounts['up-to-date'],
                watching: rawCounts.watching,
              }),
            )
          : OWNER_EMPTY_COPY[shelf];
      let suggestionsKind: NonNullable<
        AppProfileLibrary['empty']
      >['suggestionsKind'] = null;
      let suggestions: NonNullable<AppProfileLibrary['empty']>['suggestions'] =
        [];
      if (shelf === 'watchlist') {
        const trending = (await readTrendingOrNull()) ?? [];
        const libraryIds = await optionalProfileRead(fetchLibraryIds(token));
        const known = new Set<number>([
          ...(libraryIds?.watched ?? []),
          ...(libraryIds?.inProgress ?? []),
          ...(libraryIds?.watchlist ?? []),
          ...(libraryIds?.stopped ?? []),
        ]);
        suggestionsKind = 'popular';
        suggestions = trending
          .filter((s: TvSeries) => !known.has(s.id) && s.posterImage)
          .slice(0, 10)
          .map((s) => ({
            backdropColor: knownColorOrEmpty(s.backdropColor),
            inFavourites: false,
            onWatchlist: false,
            poster: s.posterImage,
            seriesId: s.id,
            slug: s.slug,
            title: s.title,
          }));
      } else if (shelf === 'favourites') {
        const finished = await optionalProfileRead(
          apiFetch<Readonly<{ items: ReadonlyArray<ListItemWithFacts> }>>(
            '/user/:id/list/:list',
            {
              accessToken: token,
              params: { id: user.id, list: 'watched' },
              query: { limit: 10 },
            },
          ),
        );
        suggestionsKind = 'favourites';
        suggestions = (finished?.items ?? []).slice(0, 10).map((s) => ({
          backdropColor: '',
          inFavourites: false,
          onWatchlist: false,
          poster: s.posterImage,
          seriesId: s.id,
          slug: s.slug,
          title: s.title,
        }));
      } else if (shelf === 'finished') {
        const trending = (await readTrendingOrNull()) ?? [];
        suggestionsKind = 'seen';
        suggestions = trending.slice(0, 8).map((s) => ({
          backdropColor: knownColorOrEmpty(s.backdropColor),
          inFavourites: false,
          onWatchlist: false,
          poster: s.posterImage,
          seriesId: s.id,
          slug: s.slug,
          title: s.title,
        }));
      } else if (shelf === 'watching') {
        const overview = await optionalProfileRead(
          apiFetch<Overview>('/me/overview', { accessToken: token }),
        );
        if ((overview?.upNext.length ?? 0) === 0) {
          suggestionsKind = 'pick-hero';
        }
      }
      empty = {
        body: ownerEmpty.sub ?? '',
        suggestions,
        suggestionsKind,
        title: ownerEmpty.title,
      };
    }
  }

  const wf = page.watchingFilters;
  const watchingFilters =
    shelf === 'watching' &&
    wf &&
    (wf.waiting > 0 || wf.snoozed > 0 || filter !== null)
      ? {
          all: rawCounts.watching,
          snoozed: wf.snoozed,
          waiting: wf.waiting,
        }
      : null;

  const vf = page.filters;
  const visitorFilters =
    !isOwner && vf ? { newCount: vf.new, sharedCount: vf.shared } : null;

  const bulkAction =
    isOwner && shelfCopy.action && page.total > 0
      ? {
          kind: shelfCopy.action.op as Exclude<
            BulkLibraryOp,
            'unstop' | 'watchlist-add'
          >,
          label: shelfCopy.action.label,
          shortLabel: shelfCopy.action.short,
        }
      : null;

  return {
    before: page.before,
    bulkAction,
    counts: toCounts(rawCounts),
    defaultShelf: fallbackDefault,
    description,
    earlierLabel:
      page.before > 0
        ? earlierLabel(page.letters, parsedQuery.from ?? undefined, page.before)
        : null,
    empty,
    episodesCount: countsEpisodesRaw ?? 0,
    filter,
    finishedCount: countsFinishedRaw ?? rawCounts.finished,
    fromLetter: parsedQuery.from,
    isOwner,
    items,
    letters: [...page.letters],
    nextCursor: page.nextCursor,
    prevCursor: page.prevCursor,
    q: parsedQuery.q,
    shelf,
    sort: parsedQuery.sort,
    sorts: availableSorts.map((id) => ({
      id,
      label: sortLabel(shelf, id),
    })),
    title: shelfCopy.label,
    total: page.total,
    username: user.username,
    visitorFilters,
    watchingFilters,
    withFilter: !isOwner ? parsedQuery.with : null,
  };
}

/** `POST /api/app/me/library/bulk`: Library multi-select batch write. */
export async function answerProfileBulk(
  viewer: ViewerContext,
  input: AppProfileBulkInput,
): Promise<AppProfileBulkResult> {
  const result = await writeMarks(
    viewer,
    {
      items: input.seriesIds.map((id) => {
        const addedAt = input.addedAt?.[id];
        return addedAt === undefined ? { id } : { addedAt, id };
      }),
      kind: 'bulk-library',
      op: input.action,
    },
    { region: async (u) => u.country || 'GB' },
  );
  if (isNoProfile(result)) {
    throw new ApiError(502, 'No profile');
  }
  if (!result.ok) {
    if (result.error === 'unauthenticated') {
      throw new ApiError(401, 'Unauthorized');
    }
    throw new ApiError(502, 'Bulk write failed');
  }
  const summary = await apiFetch<LibrarySummary>('/user/:id/library', {
    accessToken: viewer.accessToken,
    params: { id: viewer.id },
  });
  return {
    counts: toCounts(summary.counts),
    failed: [...result.data.failed],
    updatedCount: result.data.done.length,
  };
}
