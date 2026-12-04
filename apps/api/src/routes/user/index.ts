import { vValidator } from '@hono/valibot-validator';
import {
  CreateListItemSchema,
  type CreateWatchedItem,
  type CreateWatchedItemBatch,
  CreateWatchedItemBatchSchema,
  CreateWatchedItemSchema,
  type DeleteWatchedItemBatch,
  DeleteWatchedItemBatchSchema,
  type HistoryPage,
  isImportOpen,
  isSyncTag,
  type User,
  type WatchedItem,
  type WatchSourceCounts,
  watchSourceOf,
} from '@tvseri.es/schemas';
import { pick } from '@tvseri.es/utils';
import { type Context, Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

import { forgetCircleSnapshot } from '@/lib/circleSnapshot';
import {
  type FollowStatuses,
  type FollowUser,
  follow,
  getFollowers,
  getFollowing,
  isFollowing,
  unfollow,
} from '@/lib/db/follow';
import {
  addToList,
  forgetParkedWatchlistItem,
  getListItems,
  getListItemsCount,
  isInList,
  removeFromList,
} from '@/lib/db/list';
import { findUser } from '@/lib/db/user';
import {
  getAllWatchedForTvSeries,
  getWatched,
  getWatchedCount,
  getWatchedFrom,
  nearestWatchFrom,
  PROGRESS_ATTRIBUTES,
} from '@/lib/db/watched';
import { readWatchingNowMany } from '@/lib/library';
import { withListFacts } from '@/lib/listFacts';
import {
  getAllTimeSourceCounts,
  getAllTimeWatchedCount,
  getAllTimeWatchedRuntime,
} from '@/lib/profileCounters';
import { fetchTvSeriesWatchProvider } from '@/lib/tmdb/watchProviders';
import { eraseMarks, recordMarks, recordScopeMark } from '@/lib/watchLog';
import { readWriteState } from '@/lib/writeState';
import { requireAuth } from '@/middleware/auth';
import { cacheHeader } from '@/utils/cacheHeader';
import {
  ItemIdParamSchema,
  MarkSeasonParamSchema,
  MarkSeriesParamSchema,
  NumericIdSchema,
  UserIdSchema,
  UsernameParamSchema,
} from '@/utils/params';
import { parseDate, parseLimit } from '@/utils/query';
import calendar from './calendar';
import library from './library';
import match from './match';
import { requireIsMe, user } from './middleware';
import overview from './overview';
import {
  BatchMarkQuerySchema,
  DateRangeQuerySchema,
  FollowListQuerySchema,
  HistoryQuerySchema,
  ListQuerySchema,
  ScopeMarkQuerySchema,
  WatchedViewQuerySchema,
  WriteStateQuerySchema,
} from './query';
import stats from './stats';
import { forViewer } from './watchedView';

const app = new Hono();

app.route('/', stats);
app.route('/', match);
app.route('/', library);
app.route('/', overview);
app.route('/', calendar);

const parseWatchProviderFromBody = async (
  body: CreateWatchedItem,
  tvSeriesId: number,
) => {
  if (body.watchProvider !== null) {
    return body.watchProvider;
  }
  if (body.region) {
    return fetchTvSeriesWatchProvider(tvSeriesId, body.region);
  }
  return null;
};

/** "Just now" unless the body picks a date or "I don't remember" */
const whenFromBody = (body: CreateWatchedItem) =>
  body.dateUnknown
    ? { dateUnknown: true as const, watchedAt: Date.now() }
    : { watchedAt: body.watchedAt ?? Date.now() };

const MINIMAL_USER_KEYS = ['createdAt', 'id', 'username'] as const;

const toMinimalUser = (
  user: Pick<User, (typeof MINIMAL_USER_KEYS)[number]>,
): Partial<User> => pick(user, MINIMAL_USER_KEYS);

/** The public identity (the Stats page's sidebar draws "Watches on" too) */
const PUBLIC_USER_KEYS = [...MINIMAL_USER_KEYS, 'watchProviders'] as const;

const toPublicUser = (
  user: Pick<User, (typeof PUBLIC_USER_KEYS)[number]>,
): Partial<User> => pick(user, PUBLIC_USER_KEYS);

/**
 * A mark's answer, the viewer's own: the written items and the ones watched
 * before, each with where it came from, or only a view's fields of them
 */
type WriteTarget = Readonly<{
  /** `include=state` asked for */
  include: 'state' | undefined;
  /** The shows the write touched */
  seriesIds: ReadonlyArray<number>;
  userId: string;
}>;

/**
 * A viewer's write answer: its body as always, or with `include=state` its
 * fields (a list as `items`) and `state`, the touched shows after it
 * (`readWriteState`)
 */
const writeAnswer = async <T>(
  c: Context,
  body: T,
  status: 200 | 201,
  { include, seriesIds, userId }: WriteTarget,
) => {
  if (!include) {
    return c.json(body, status);
  }
  const fields = Array.isArray(body) ? { items: body } : body;
  const state = await readWriteState(userId, seriesIds, Date.now());
  return c.json({ ...fields, state }, status);
};

const markWatchedResponse = (
  c: Context,
  items: ReadonlyArray<WatchedItem>,
  view: keyof typeof VIEW_ATTRIBUTES | undefined,
  target: WriteTarget,
) => {
  const own = forViewer(items, true);
  return writeAnswer(
    c,
    view ? own.map((item) => pick(item, VIEW_ATTRIBUTES[view])) : own,
    201,
    target,
  );
};

const validateBatchWatchedItemsOwnership = (
  items: CreateWatchedItemBatch | DeleteWatchedItemBatch,
  authenticatedUserId: string,
) => {
  const invalidItems = items.filter(
    (item) => item.userId !== authenticatedUserId,
  );
  if (invalidItems.length > 0) {
    throw new HTTPException(403, {
      message: 'Forbidden: Some items do not belong to the authenticated user',
    });
  }
};

const enrichUsersWithFollowInfo = (
  users: ReadonlyArray<FollowUser>,
  statuses: FollowStatuses | undefined,
  userFromSession?: User,
  // On your own followers list everyone follows you, so don't flag it
  { hideIsFollower = false }: Readonly<{ hideIsFollower?: boolean }> = {},
) =>
  users.map((user) => ({
    ...toMinimalUser(user),
    followerCount: user.followerCount ?? 0,
    followingCount: user.followingCount ?? 0,
    isFollower: !hideIsFollower && (statuses?.followers.has(user.id) ?? false),
    isFollowing: statuses?.following.has(user.id) ?? false,
    isMe: userFromSession?.id === user.id,
  }));

/** `?include=watching` on the follow lists: each row gains `watching` */
const withWatching = async <T extends Readonly<{ id?: string }>>(
  include: 'watching' | undefined,
  rows: ReadonlyArray<T>,
) => {
  if (include !== 'watching') {
    return rows;
  }
  const watching = await readWatchingNowMany(
    rows.flatMap((row) => (row.id ? [row.id] : [])),
  );
  return rows.map((row) => ({
    ...row,
    watching: (row.id && watching.get(row.id)) || null,
  }));
};

app.get('/by-username/:username', async (c) => {
  // Public identity only: kept by the CDN a minute, a 404 too
  c.header('Cache-Control', cacheHeader('profileLookup'));
  // A name no one can have is a 404 like an unknown one
  const username = v.safeParse(UsernameParamSchema, c.req.param('username'));
  const user = username.success
    ? await findUser({ username: username.output })
    : null;

  if (!user || user.deletionRequestedAt) {
    return c.notFound();
  }

  return c.json(toPublicUser(user));
});

app.get(
  '/:id/watched/count',
  user(),
  vValidator('query', DateRangeQuerySchema),
  async (c) => {
    const user = c.get('user');
    const startDate = parseDate(c.req.valid('query').start_date);
    const endDate = parseDate(c.req.valid('query').end_date);

    // Date-ranged counts query the range; all-time reads the running counter
    // (getWatchedCount only applies a range when both dates are set)
    const count =
      startDate && endDate
        ? await getWatchedCount({ endDate, startDate, userId: user.id })
        : await getAllTimeWatchedCount(user.id);

    return c.json({ count });
  },
);

// All-time runtime: a permanent counter, updated incrementally by the watched
// subscriber. Not CDN-cached (no Cache-Control), like /watched/count, so a
// new watch shows up right away.
app.get('/:id/watched/runtime', user(), async (c) => {
  const user = c.get('user');
  const runtime = await getAllTimeWatchedRuntime(user.id);

  return c.json({ runtime });
});

// Came from's counts (`WatchSourceCounts`): members see them on anyone's
// History, as they see the sources on its rows. Kept like the runtime counter
app.get('/:id/watched/sources', user(), requireAuth(), async (c) => {
  const counts: WatchSourceCounts = await getAllTimeSourceCounts(
    c.get('user').id,
  );
  return c.json(counts);
});

/** `?view=track`: what the /track page and the marking store read per watched episode */
const TRACK_ATTRIBUTES = [
  ...PROGRESS_ATTRIBUTES,
  // Undo of an unmark puts an imported episode back in its import
  'importId',
  // Where it came from (with the import id and provider, `forViewer`)
  'source',
  'watchProviderLogoPath',
  'watchProviderName',
] as const;

/**
 * `?view=progress`: only what progress UI needs (in-progress tiles, the
 * watched store), instead of full items with titles, stills and providers.
 * `?view=track`: progress plus the watch provider (and its logo URL).
 */
const VIEW_ATTRIBUTES = {
  progress: PROGRESS_ATTRIBUTES,
  track: TRACK_ATTRIBUTES,
} as const;

app.get(
  '/:id/watched/series/:series-id{[0-9]+}',
  user(),
  requireAuth(),
  vValidator('param', MarkSeriesParamSchema),
  vValidator('query', WatchedViewQuerySchema),
  async (c) => {
    const user = c.get('user');
    const { view } = c.req.valid('query');
    const items = await getAllWatchedForTvSeries({
      attributes: view ? VIEW_ATTRIBUTES[view] : undefined,
      tvSeriesId: c.req.valid('param')['series-id'],
      userId: user.id,
    });

    // Progress reads no source: those few fields only
    return c.json(
      view === 'progress'
        ? items
        : forViewer(items, c.get('auth').user.id === user.id),
    );
  },
);

// The mark-watched POSTs look the series up after validating the body, in
// parallel with the reads that don't need it (the watch provider too)
app.post(
  '/:id/watched/series/:series-id{[0-9]+}',
  user(),
  requireIsMe(),
  vValidator('param', MarkSeriesParamSchema),
  vValidator('query', ScopeMarkQuerySchema),
  vValidator('json', CreateWatchedItemSchema),
  async (c) => {
    const body = c.req.valid('json');
    const user = c.get('user');
    const { 'series-id': seriesId } = c.req.valid('param');
    const watchedItems = await recordScopeMark(
      user.id,
      { seriesId },
      {
        watchProvider: parseWatchProviderFromBody(body, seriesId),
        when: whenFromBody(body),
      },
    );

    if (!watchedItems) {
      return c.notFound();
    }
    const { include, view } = c.req.valid('query');
    return markWatchedResponse(c, watchedItems, view, {
      include,
      seriesIds: [seriesId],
      userId: user.id,
    });
  },
);

app.post(
  '/:id/watched/series/:series-id{[0-9]+}/season/:season{[0-9]+}',
  user(),
  requireIsMe(),
  vValidator('param', MarkSeasonParamSchema),
  vValidator('query', ScopeMarkQuerySchema),
  vValidator('json', CreateWatchedItemSchema),
  async (c) => {
    const body = c.req.valid('json');
    const user = c.get('user');
    const { 'series-id': seriesId, season: seasonNumber } =
      c.req.valid('param');
    const watchedItems = await recordScopeMark(
      user.id,
      { seasonNumber, seriesId },
      {
        watchProvider: parseWatchProviderFromBody(body, seriesId),
        when: whenFromBody(body),
      },
    );

    if (!watchedItems) {
      return c.notFound();
    }
    const { include, view } = c.req.valid('query');
    return markWatchedResponse(c, watchedItems, view, {
      include,
      seriesIds: [seriesId],
      userId: user.id,
    });
  },
);

app.delete(
  '/:id/watched/series/:series-id{[0-9]+}',
  user(),
  requireIsMe(),
  vValidator('param', MarkSeriesParamSchema),
  vValidator('query', WriteStateQuerySchema),
  async (c) => {
    const userId = c.get('user').id;
    const seriesId = c.req.valid('param')['series-id'];
    const found = await eraseMarks(userId, { seriesId });
    if (!found) {
      return c.notFound();
    }
    return writeAnswer(c, { message: 'OK' }, 200, {
      include: c.req.valid('query').include,
      seriesIds: [seriesId],
      userId,
    });
  },
);

app.delete(
  '/:id/watched/series/:series-id{[0-9]+}/season/:season{[0-9]+}',
  user(),
  requireIsMe(),
  vValidator('param', MarkSeasonParamSchema),
  vValidator('query', WriteStateQuerySchema),
  async (c) => {
    const userId = c.get('user').id;
    const { 'series-id': seriesId, season: seasonNumber } =
      c.req.valid('param');
    const found = await eraseMarks(userId, { seasonNumber, seriesId });
    if (!found) {
      return c.notFound();
    }
    return writeAnswer(c, { message: 'OK' }, 200, {
      include: c.req.valid('query').include,
      seriesIds: [seriesId],
      userId,
    });
  },
);

app.get(
  '/:id/watched',
  user(),
  requireAuth(),
  vValidator('query', HistoryQuerySchema),
  async (c) => {
    const user = c.get('user');
    const query = c.req.valid('query');
    const startDate = parseDate(query.start_date);
    const endDate = parseDate(query.end_date);
    const read = {
      endDate,
      options: {
        cursor: query.cursor,
        limit: parseLimit(query.limit, { max: 100 }),
        sortDirection: query.sort_direction,
      },
      startDate,
      userId: user.id,
    };
    const result = query.from
      ? await getWatchedFrom({ ...read, from: query.from })
      : await getWatched(read);
    const page = {
      ...result,
      items: forViewer(result.items, c.get('auth').user.id === user.id),
    };
    // A filtered range's first page that holds nothing from the source names
    // its nearest newer watch, so a month it never touched can point to it
    // (the diary reads on to the older ones itself)
    if (
      !query.from ||
      query.cursor ||
      !startDate ||
      !endDate ||
      page.items.length > 0
    ) {
      return c.json(page);
    }
    const newer =
      endDate.getTime() < Date.now()
        ? await nearestWatchFrom({
            after: endDate.getTime(),
            from: query.from,
            userId: user.id,
          })
        : null;
    return c.json({ ...page, newer } satisfies HistoryPage);
  },
);

app.post(
  '/:id/watched/batch',
  user(),
  requireIsMe(),
  vValidator('query', BatchMarkQuerySchema),
  vValidator('json', CreateWatchedItemBatchSchema),
  async (c) => {
    const body = c.req.valid('json');
    const user = c.get('user');
    const { include, restore } = c.req.valid('query');

    validateBatchWatchedItemsOwnership(body, user.id);

    // An episode Undo puts back rejoins its import only while that import
    // can still be undone: otherwise it is restored as an ordinary mark. A
    // sync's tag has no Undo to protect, so it stays (the card reads by it).
    // Its source stays either way: read from the id when Undo sends none
    const marks = body.map(({ importId, source, userId: _, ...mark }) => ({
      ...mark,
      ...(restore && {
        source:
          source ??
          watchSourceOf({
            importId,
            watchProviderName: mark.watchProvider?.name,
          }),
      }),
      ...(importId &&
        (isSyncTag(importId) || isImportOpen(user.lastImport, importId)) && {
          importId,
        }),
    }));
    const watchedItems = await recordMarks(user.id, marks, {
      writer: restore ? 'restore' : 'viewer',
    });
    return writeAnswer(c, watchedItems, 201, {
      include,
      seriesIds: body.map((item) => item.tvSeries.id),
      userId: user.id,
    });
  },
);

// POST, not DELETE: not every client and proxy passes a DELETE's body on
app.post(
  '/:id/watched/batch/delete',
  user(),
  requireIsMe(),
  vValidator('query', WriteStateQuerySchema),
  vValidator('json', DeleteWatchedItemBatchSchema),
  async (c) => {
    const body = c.req.valid('json');
    const user = c.get('user');

    validateBatchWatchedItemsOwnership(body, user.id);

    await eraseMarks(user.id, {
      episodes: body.map((item) => ({
        episodeNumber: item.episodeNumber,
        seasonNumber: item.seasonNumber,
        seriesId: item.tvSeries.id,
      })),
    });
    return writeAnswer(c, { message: 'OK' }, 201, {
      include: c.req.valid('query').include,
      seriesIds: body.map((item) => item.tvSeries.id),
      userId: user.id,
    });
  },
);

app.get(
  '/:id/list/:list{favorites|in_progress|resuming_soon|up_to_date|watched|watchlist}/count',
  user(),
  vValidator('query', DateRangeQuerySchema),
  async (c) => {
    const user = c.get('user');
    const listId = c.req.param('list').toUpperCase();
    const startDate = parseDate(c.req.valid('query').start_date);
    const endDate = parseDate(c.req.valid('query').end_date);

    const count = await getListItemsCount({
      endDate,
      listId,
      startDate,
      userId: user.id,
    });

    return c.json({ count });
  },
);

app.get(
  '/:id/list/:list{favorites|in_progress|resuming_soon|up_to_date|watched|watchlist}/:item-id{[0-9]+}',
  user(),
  requireAuth(),
  vValidator('param', ItemIdParamSchema),
  async (c) => {
    const user = c.get('user');
    const listId = c.req.param('list').toUpperCase();
    const itemId = c.req.valid('param')['item-id'];

    const value = await isInList({
      id: itemId,
      listId,
      userId: user.id,
    });

    return c.json({ value }, 200);
  },
);

app.get(
  '/:id/list/:list{favorites|in_progress|resuming_soon|up_to_date|watched|watchlist}',
  user(),
  requireAuth(),
  vValidator('query', ListQuerySchema),
  async (c) => {
    const user = c.get('user');
    const listId = c.req.param('list').toUpperCase();
    const query = c.req.valid('query');
    const startDate = parseDate(query.start_date);
    const endDate = parseDate(query.end_date);
    const limit = parseLimit(query.limit, { max: 100 });
    const result = await getListItems({
      endDate,
      listId,
      options: {
        cursor: query.cursor,
        limit,
        sortBy: query.sort_by,
        sortDirection: query.sort_direction,
      },
      startDate,
      userId: user.id,
    });

    if (query.include !== 'facts') {
      return c.json(result);
    }
    return c.json({
      ...result,
      items: await withListFacts(user.id, result.items, Date.now()),
    });
  },
);

app.post(
  '/:id/list/:list{favorites|watchlist}',
  user(),
  requireIsMe(),
  vValidator('query', WriteStateQuerySchema),
  vValidator('json', CreateListItemSchema),
  async (c) => {
    const user = c.get('user');
    const listId = c.req.param('list').toUpperCase();
    const body = c.req.valid('json');

    await addToList({
      item: body,
      listId,
      userId: user.id,
    });

    return writeAnswer(c, { message: 'OK' }, 201, {
      include: c.req.valid('query').include,
      seriesIds: [body.id],
      userId: user.id,
    });
  },
);

app.delete(
  '/:id/list/:list{favorites|in_progress|watchlist}/:itemId{[0-9]+}',
  user(),
  requireIsMe(),
  vValidator('param', v.object({ itemId: NumericIdSchema })),
  vValidator('query', WriteStateQuerySchema),
  async (c) => {
    const user = c.get('user');
    const listId = c.req.param('list').toUpperCase();
    const itemId = c.req.valid('param').itemId;

    await Promise.all([
      removeFromList({
        id: itemId,
        listId,
        userId: user.id,
      }),
      // Taken off by hand: a parked entry must not come back on an unmark
      listId === 'WATCHLIST' &&
        forgetParkedWatchlistItem({ id: itemId, userId: user.id }),
    ]);

    return writeAnswer(c, { message: 'OK' }, 200, {
      include: c.req.valid('query').include,
      seriesIds: [itemId],
      userId: user.id,
    });
  },
);

app.post('/:id/follow', user(), requireAuth(), async (c) => {
  const { user: userFromSession } = c.get('auth');
  const user = c.get('user');

  if (user.id === userFromSession.id) {
    throw new HTTPException(400, {
      message: 'You cannot follow yourself',
    });
  }

  await follow({
    targetUserId: user.id,
    userId: userFromSession.id,
  });
  await forgetCircleSnapshot(userFromSession.id);

  return c.json({ message: 'OK' });
});

app.delete('/:id/unfollow', user(), requireAuth(), async (c) => {
  const { user: userFromSession } = c.get('auth');
  const user = c.get('user');

  if (user.id === userFromSession.id) {
    throw new HTTPException(400, {
      message: 'You cannot unfollow yourself',
    });
  }

  await unfollow({
    targetUserId: user.id,
    userId: userFromSession.id,
  });
  await forgetCircleSnapshot(userFromSession.id);

  return c.json({ message: 'OK' });
});

app.get('/:id/followers/count', user(), (c) => {
  const user = c.get('user');
  return c.json({ count: user.followerCount ?? 0 });
});

app.get('/:id/following/count', user(), (c) => {
  const user = c.get('user');
  return c.json({ count: user.followingCount ?? 0 });
});

const OtherUserParamSchema = v.object({ other: UserIdSchema });

app.get(
  '/:id/following/:other',
  user(),
  requireAuth(),
  vValidator('param', OtherUserParamSchema),
  async (c) => {
    const user = c.get('user');
    const followingId = c.req.valid('param').other;
    const isFollowingResult = await isFollowing({
      targetUserId: followingId,
      userId: user.id,
    });
    return c.json({ value: isFollowingResult });
  },
);

app.get(
  '/:id/followers',
  user(),
  requireAuth(),
  vValidator('query', FollowListQuerySchema),
  async (c) => {
    const { user: userFromSession } = c.get('auth');

    const user = c.get('user');
    const limit = parseLimit(c.req.valid('query').limit, { max: 100 });
    // The viewer's follow statuses are read in parallel with the users
    const { items, nextCursor, statuses } = await getFollowers({
      options: {
        cursor: c.req.valid('query').cursor,
        limit,
        sortDirection: c.req.valid('query').sort_direction,
      },
      userId: user.id,
      viewerId: userFromSession.id,
    });

    const enrichedUsers = enrichUsersWithFollowInfo(
      items,
      statuses,
      userFromSession,
      { hideIsFollower: userFromSession.id === user.id },
    );

    return c.json({
      items: await withWatching(c.req.valid('query').include, enrichedUsers),
      nextCursor,
    });
  },
);

app.get(
  '/:id/following',
  user(),
  requireAuth(),
  vValidator('query', FollowListQuerySchema),
  async (c) => {
    const { user: userFromSession } = c.get('auth');

    const user = c.get('user');
    const limit = parseLimit(c.req.valid('query').limit, { max: 100 });
    // The viewer's follow statuses are read in parallel with the users
    const { items, nextCursor, statuses } = await getFollowing({
      options: {
        cursor: c.req.valid('query').cursor,
        limit,
        sortDirection: c.req.valid('query').sort_direction,
      },
      userId: user.id,
      viewerId: userFromSession.id,
    });

    const enrichedUsers = enrichUsersWithFollowInfo(
      items,
      statuses,
      userFromSession,
    );

    return c.json({
      items: await withWatching(c.req.valid('query').include, enrichedUsers),
      nextCursor,
    });
  },
);

export default app;
