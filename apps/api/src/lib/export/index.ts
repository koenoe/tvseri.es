import { marshall } from '@aws-sdk/util-dynamodb';
import { SCROBBLE_PROVIDERS } from '@tvseri.es/constants';
import {
  CONNECTION_STATUSES,
  ConnectionServiceSchema,
  ConnectionUnresolvedSchema,
  compareEpisodes,
  type ExportEverything,
  type ExportedConnection,
  type ExportedListItem,
  type ExportedReviewEntry,
  type ExportedWatchedItem,
  type User,
} from '@tvseri.es/schemas';
import { Resource } from 'sst';
import * as v from 'valibot';

import { connectionsPk } from '@/lib/db/connections/keys';
import { getFollowers, getFollowing } from '@/lib/db/follow';
import {
  LIST_PREFIX,
  PREF_PREFIX,
  PREF_SERIES_PREFIX,
  userPk,
} from '@/lib/db/list/keys';
import { toSeriesPrefs } from '@/lib/db/prefs';
import { queryAll } from '@/lib/db/query';
import { WATCHED_SK_PREFIX, watchedPk } from '@/lib/db/watched/keys';
import { findWebhookTokenByUserAndType } from '@/lib/db/webhooks';
import { toCsv } from './csv';

/** Every item of one user's partition whose sort key starts with `prefix` */
const partitionQuery = (table: string, pk: string, prefix: string) => ({
  ExpressionAttributeValues: marshall({
    ':pk': pk,
    ':prefix': prefix,
  }),
  KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
  TableName: table,
});

const WATCHED_ATTRIBUTES = [
  'seriesId',
  'title',
  'seasonNumber',
  'episodeNumber',
  'episodeTitle',
  'runtime',
  'watchedAt',
  'dateUnknown',
  'watchProviderName',
] as const;

/** Every watched episode of the user, dated or not, oldest first */
const fetchWatched = async (
  userId: string,
): Promise<ReadonlyArray<ExportedWatchedItem>> => {
  const items = await queryAll({
    ...partitionQuery(
      Resource.Watched.name,
      watchedPk(userId),
      WATCHED_SK_PREFIX,
    ),
    ExpressionAttributeNames: Object.fromEntries(
      WATCHED_ATTRIBUTES.map((name) => [`#${name}`, name]),
    ),
    ProjectionExpression: WATCHED_ATTRIBUTES.map((name) => `#${name}`).join(
      ', ',
    ),
  });

  return items
    .map((item) => ({
      episodeNumber: Number(item.episodeNumber),
      episodeTitle: (item.episodeTitle as string | undefined) || null,
      markedAt: Number(item.watchedAt),
      runtime: Number(item.runtime ?? 0),
      seasonNumber: Number(item.seasonNumber),
      seriesId: Number(item.seriesId),
      title: String(item.title ?? ''),
      watchedAt:
        item.dateUnknown === true
          ? null
          : new Date(Number(item.watchedAt)).toISOString(),
      watchProvider: (item.watchProviderName as string | undefined) || null,
    }))
    .sort(
      (a, b) =>
        a.markedAt - b.markedAt ||
        a.seriesId - b.seriesId ||
        compareEpisodes(a, b),
    );
};

/**
 * The watch history as the importer reads it: title, season, episode, date,
 * watchProvider. `date` is the day (YYYY-MM-DD, UTC); an "I don't remember"
 * episode has an empty `date`.
 */
export const exportHistoryCsv = async (userId: string) => {
  const watched = await fetchWatched(userId);
  return toCsv(
    ['title', 'season', 'episode', 'date', 'watchProvider'],
    watched.map((item) => [
      item.title,
      item.seasonNumber,
      item.episodeNumber,
      item.watchedAt?.slice(0, 10),
      item.watchProvider,
    ]),
  );
};

const LIST_SK = /^LIST#([A-Z_]+|[^#]+)#ITEM#(\d+)$/;

const fetchLists = async (userId: string) => {
  const items = await queryAll(
    partitionQuery(Resource.Lists.name, userPk(userId), LIST_PREFIX),
  );
  const lists: Record<string, ExportedListItem[]> = {};
  for (const item of items) {
    const match = LIST_SK.exec(String(item.sk));
    if (match?.[1]) {
      const list = lists[match[1]] ?? [];
      list.push({
        addedAt: Number(item.createdAt ?? 0),
        id: Number(match[2]),
        title: String(item.title ?? ''),
      });
      lists[match[1]] = list;
    }
  }
  return lists;
};

const fetchPrefs = async (userId: string) =>
  (
    await queryAll(
      partitionQuery(Resource.Lists.name, userPk(userId), PREF_PREFIX),
    )
  ).map((item) => ({
    seriesId: Number(String(item.sk).replace(PREF_SERIES_PREFIX, '')),
    ...toSeriesPrefs(item as Parameters<typeof toSeriesPrefs>[0]),
  }));

const FOLLOW_PAGE = 100;

const fetchPeople = async (list: typeof getFollowers, userId: string) => {
  const people: { id: string; username: string }[] = [];
  let cursor: string | null = null;
  do {
    const page: Awaited<ReturnType<typeof getFollowers>> = await list({
      options: { cursor, limit: FOLLOW_PAGE },
      userId,
    });
    people.push(...page.items.map(({ id, username }) => ({ id, username })));
    cursor = page.nextCursor;
  } while (cursor);
  return people;
};

/**
 * Read by name only: the connection item also holds the sealed session, the
 * linking browser and a sync's cursor, none of which may leave
 */
const STREAMING_ATTRIBUTES = [
  'sk',
  'service',
  'status',
  'createdAt',
  'lastSyncedAt',
  'syncedThrough',
  'profileName',
  'kind',
  'row',
  'watchedAt',
  'resolvedAt',
  'dismissedAt',
] as const;

const ConnectionItemSchema = v.object({
  createdAt: v.number(),
  lastSyncedAt: v.nullable(v.number()),
  profileName: v.nullable(v.string()),
  service: ConnectionServiceSchema,
  status: v.picklist(CONNECTION_STATUSES),
  syncedThrough: v.optional(v.nullable(v.number())),
});

/** What Disconnect keeps of a connection (`RESUME#<service>`) */
const ResumeItemSchema = v.object({
  sk: v.pipe(
    v.string(),
    v.transform((sk) => sk.slice('RESUME#'.length)),
    ConnectionServiceSchema,
  ),
  syncedThrough: v.optional(v.nullable(v.number())),
});

const OpenEntrySchema = v.object({
  kind: ConnectionUnresolvedSchema.entries.kind,
  row: ConnectionUnresolvedSchema.entries.row,
  watchedAt: v.number(),
});

const ClosedEntrySchema = v.object({
  dismissedAt: v.optional(v.number()),
  resolvedAt: v.optional(v.number()),
});

const isoOrNull = (ms: number | null | undefined) =>
  ms == null ? null : new Date(ms).toISOString();

/** `UNRESOLVED#<service>#<key>` or `CLOSED#<service>#<key>` */
const REVIEW_SK = /^(UNRESOLVED|CLOSED)#([a-z]+)#(.+)$/;

/** The review entry an item is, if it is one */
const reviewEntryOf = (
  item: Readonly<Record<string, unknown>>,
): ExportedReviewEntry | null => {
  const [, prefix, rawService, key] = REVIEW_SK.exec(String(item.sk)) ?? [];
  const service = v.safeParse(ConnectionServiceSchema, rawService);
  if (!service.success || !key) {
    return null;
  }
  if (prefix === 'UNRESOLVED') {
    const open = v.safeParse(OpenEntrySchema, item);
    return open.success
      ? {
          closedAt: null,
          key,
          kind: open.output.kind,
          row: open.output.row,
          service: service.output,
          state: 'open',
          watchedAt: isoOrNull(open.output.watchedAt),
        }
      : null;
  }
  const closed = v.safeParse(ClosedEntrySchema, item);
  if (!closed.success) {
    return null;
  }
  const { dismissedAt, resolvedAt } = closed.output;
  return {
    closedAt: isoOrNull(resolvedAt ?? dismissedAt),
    key,
    kind: null,
    row: null,
    service: service.output,
    state: resolvedAt === undefined ? 'dismissed' : 'resolved',
    watchedAt: null,
  };
};

/**
 * The streaming connections, what Disconnect kept of others, and the review
 * list: the user's Connections partition as account deletion clears it
 * (lib/account/delete.ts), less the link code and the open counts
 */
const fetchStreaming = async (userId: string) => {
  const items = await queryAll({
    ExpressionAttributeNames: Object.fromEntries(
      STREAMING_ATTRIBUTES.map((name) => [`#${name}`, name]),
    ),
    ExpressionAttributeValues: marshall({ ':pk': connectionsPk(userId) }),
    KeyConditionExpression: 'pk = :pk',
    ProjectionExpression: STREAMING_ATTRIBUTES.map((name) => `#${name}`).join(
      ', ',
    ),
    TableName: Resource.Connections.name,
  });
  const streaming: ExportedConnection[] = [];
  const disconnected: Array<
    ExportEverything['connections']['disconnected'][number]
  > = [];
  const reviewList: ExportedReviewEntry[] = [];
  for (const item of items) {
    if (String(item.sk).startsWith('RESUME#')) {
      const resume = v.safeParse(ResumeItemSchema, item);
      if (resume.success) {
        disconnected.push({
          service: resume.output.sk,
          syncedThrough: isoOrNull(resume.output.syncedThrough),
        });
      }
      continue;
    }
    if (String(item.sk).startsWith('SERVICE#')) {
      const connection = v.safeParse(ConnectionItemSchema, item);
      if (connection.success) {
        const { createdAt, lastSyncedAt, syncedThrough, ...rest } =
          connection.output;
        streaming.push({
          ...rest,
          lastSyncedAt: isoOrNull(lastSyncedAt),
          linkedAt: new Date(createdAt).toISOString(),
          syncedThrough: isoOrNull(syncedThrough),
        });
      }
      continue;
    }
    const entry = reviewEntryOf(item);
    if (entry) {
      reviewList.push(entry);
    }
  }
  return { disconnected, reviewList, streaming };
};

/** Everything stored about the user; never a secret (see ExportEverything) */
export const exportEverything = async (
  user: User,
): Promise<ExportEverything> => {
  const { role: _role, version: _version, ...profile } = user;
  const [watched, lists, prefs, followers, following, tokens, streaming] =
    await Promise.all([
      fetchWatched(user.id),
      fetchLists(user.id),
      fetchPrefs(user.id),
      fetchPeople(getFollowers, user.id),
      fetchPeople(getFollowing, user.id),
      Promise.all(
        SCROBBLE_PROVIDERS.map((type) =>
          findWebhookTokenByUserAndType({ type, userId: user.id }),
        ),
      ),
      fetchStreaming(user.id),
    ]);

  return {
    connections: {
      disconnected: streaming.disconnected,
      plex: tokens.some(Boolean),
      streaming: streaming.streaming,
    },
    exportedAt: new Date().toISOString(),
    followers,
    following,
    lists,
    prefs,
    profile,
    reviewList: streaming.reviewList,
    watched,
  };
};
