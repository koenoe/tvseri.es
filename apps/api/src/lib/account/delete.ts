import {
  type AttributeValue,
  DeleteItemCommand,
  GetItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { RoleSchema } from '@tvseri.es/schemas';
import {
  authRefreshPartition,
  authSubject,
  emailKey,
  userKey,
} from '@tvseri.es/utils';
import { Resource } from 'sst';
import { deleteAppleSignIn } from '@/lib/account/apple';
import { circleSnapshotKey } from '@/lib/circleSnapshotKey';
import { batchWrite } from '@/lib/db/batch';
import { deleteExistingCacheItems } from '@/lib/db/cache';
import client from '@/lib/db/client';
import { writeIf } from '@/lib/db/conditional';
import { connectionsPk } from '@/lib/db/connections/keys';
import { revokeLinkCode } from '@/lib/db/connections/linkCode';
import { followersPk, followingPk } from '@/lib/db/follow/keys';
import { userPk } from '@/lib/db/list/keys';
import { notificationKeysOf } from '@/lib/db/notifications';
import { deletePasskeys } from '@/lib/db/passkeys';
import { queryPages } from '@/lib/db/query';
import { isLiveUser, releaseHandleClaim } from '@/lib/db/user';
import { WATCHED_SK_PREFIX, watchedPk } from '@/lib/db/watched/keys';
import { profileCounterCacheKeys } from '@/lib/profileCounters';
import { getStatsInvalidationKeys } from '@/lib/stats/keys';

/**
 * Only when the claim names this user. The auth service writes one with every
 * new user; older users have none, and deleting a missing item is a no-op.
 * Without this, the address could never sign up again.
 */
const releaseEmailClaim = async (email: string, userId: string) => {
  await writeIf(
    new DeleteItemCommand({
      ConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: marshall({ ':userId': userId }),
      Key: marshall({ pk: emailKey(email) }),
      TableName: Resource.Users.name,
    }),
  );
};

/**
 * Handle (`HANDLE#<username>`) and email (`EMAIL#…`) claims, each deleted only
 * when it names this user. Read before the Users item goes; a re-run finds no
 * user and stops.
 */
const deleteClaims = async (userId: string) => {
  const { Item } = await client.send(
    new GetItemCommand({
      ConsistentRead: true,
      Key: marshall({ pk: userKey(userId) }),
      ProjectionExpression: 'username, email',
      TableName: Resource.Users.name,
    }),
  );
  const { email, username } = Item ? unmarshall(Item) : {};
  if (typeof username === 'string' && username) {
    await releaseHandleClaim(username, userId);
  }
  if (typeof email === 'string' && email) {
    await releaseEmailClaim(email, userId);
  }
};

/**
 * Delete account, as steps on a queue (lambdas/deleteAccount.ts):
 * - `data`: their phones (nothing is told to a deleted account), the
 *   streaming connections (stored sign-ins and the live link code), then follows (both ways; the follow stream fixes the other
 *   users' counts) and the watched history (the watched stream then clears
 *   lists);
 * - `lists` (15 min later, once the stream settled): lists and prefs,
 *   sign-ins, the cache keys, Sign in with Apple (its tokens revoked at
 *   Apple, its Apple ID released), the passkeys and their claims, the
 *   handle and email claims, then the Users item;
 * - `sweep` (15 min later): phones, connections, follows, watched, sign-ins (Apple's
 *   and passkeys too) and lists once more, for rows written while it ran.
 * Every step deletes final state only, so any of them can run again.
 */
const DELETE_ACCOUNT_STEPS = ['data', 'lists', 'sweep'] as const;

export type DeleteAccountStep = (typeof DELETE_ACCOUNT_STEPS)[number];

/** User ids are ULIDs (26 upper-case letters and digits) */
const USER_ID = /^[0-9A-Z]{26}$/;

export type DeleteAccountMessage = Readonly<{
  userId: string;
  step: DeleteAccountStep;
}>;

export const NEXT_STEP: Readonly<
  Record<
    DeleteAccountStep,
    Readonly<{ step: DeleteAccountStep; delaySeconds: number }> | null
  >
> = {
  data: { delaySeconds: 900, step: 'lists' },
  lists: { delaySeconds: 900, step: 'sweep' },
  sweep: null,
};

type Key = Record<string, AttributeValue>;

const FIRST_YEAR = 2000;

const deleteQueried = async (
  tableName: string,
  query: Readonly<{
    IndexName?: string;
    KeyConditionExpression: string;
    ExpressionAttributeValues: Key;
  }>,
  keyOf: (item: Key) => Key,
  hasTime: () => boolean,
): Promise<'done' | 'continue'> => {
  if (!hasTime()) {
    return 'continue';
  }
  for await (const page of queryPages({
    ...query,
    ProjectionExpression: 'pk, sk',
    TableName: tableName,
  })) {
    await batchWrite(
      tableName,
      (page.Items ?? []).map((item) => ({
        DeleteRequest: { Key: keyOf(item) },
      })),
    );
    if (page.LastEvaluatedKey && !hasTime()) {
      return 'continue';
    }
  }
  return 'done';
};

const tableKey = (item: Key): Key => ({ pk: item.pk!, sk: item.sk! });

const deleteWatched = (userId: string, hasTime: () => boolean) =>
  deleteQueried(
    Resource.Watched.name,
    {
      ExpressionAttributeValues: marshall({
        ':pk': watchedPk(userId),
        ':prefix': WATCHED_SK_PREFIX,
      }),
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    },
    tableKey,
    hasTime,
  );

/** List items and per-show prefs: everything in the user's Lists partition */
const deleteLists = (userId: string, hasTime: () => boolean) =>
  deleteQueried(
    Resource.Lists.name,
    {
      ExpressionAttributeValues: marshall({ ':pk': userPk(userId) }),
      KeyConditionExpression: 'pk = :pk',
    },
    tableKey,
    hasTime,
  );

/**
 * Refresh rows in the auth service's storage, one partition per role: a later
 * role change keeps the subject the user signed in with.
 */
const deleteSignIns = async (userId: string, hasTime: () => boolean) => {
  for (const role of RoleSchema.options) {
    const outcome = await deleteQueried(
      Resource.AuthSignIns.name,
      {
        ExpressionAttributeValues: marshall({
          ':pk': authRefreshPartition(await authSubject(userId, role)),
        }),
        KeyConditionExpression: 'pk = :pk',
      },
      tableKey,
      hasTime,
    );
    if (outcome === 'continue') {
      return outcome;
    }
  }
  return 'done';
};

/** The live link code's item lives under the code, not the user, so it goes first */
const deleteConnections = async (userId: string, hasTime: () => boolean) => {
  if (!hasTime()) {
    return 'continue';
  }
  await revokeLinkCode(userId);
  return deleteQueried(
    Resource.Connections.name,
    {
      ExpressionAttributeValues: marshall({ ':pk': connectionsPk(userId) }),
      KeyConditionExpression: 'pk = :pk',
    },
    tableKey,
    hasTime,
  );
};

/**
 * Their phones first of all: from here on nothing can be told to one. A few
 * keys, so one go
 */
const deleteNotifications = async (userId: string) => {
  await batchWrite(
    Resource.Notifications.name,
    (await notificationKeysOf(userId)).map((Key) => ({
      DeleteRequest: { Key },
    })),
  );
};

const deleteFollows = async (userId: string, hasTime: () => boolean) => {
  // gsi1: the user's followers; gsi2: who the user follows
  for (const [index, key] of [
    ['gsi1', followersPk(userId)],
    ['gsi2', followingPk(userId)],
  ] as const) {
    const outcome = await deleteQueried(
      Resource.Follow.name,
      {
        ExpressionAttributeValues: marshall({ ':pk': key }),
        IndexName: index,
        KeyConditionExpression: `${index}pk = :pk`,
      },
      tableKey,
      hasTime,
    );
    if (outcome === 'continue') {
      return outcome;
    }
  }
  return 'done';
};

/** Every Cache key that holds this user's data (counters, stats, Your circle) */
const userCacheKeys = (userId: string, now: Date) => {
  const years = Array.from(
    { length: now.getUTCFullYear() + 2 - FIRST_YEAR },
    (_, index) => FIRST_YEAR + index,
  );
  return [
    ...new Set([
      ...profileCounterCacheKeys(userId),
      ...years.flatMap((year) => getStatsInvalidationKeys(userId, year)),
      circleSnapshotKey(userId),
    ]),
  ];
};

/**
 * Returns 'continue' when it ran out of time (the caller queues the same step
 * again).
 */
export const runDeleteAccountStep = async (
  { step, userId }: DeleteAccountMessage,
  hasTime: () => boolean,
): Promise<'done' | 'continue' | 'refused'> => {
  if (
    !DELETE_ACCOUNT_STEPS.includes(step) ||
    !USER_ID.test(userId) ||
    // Only a user who asked (the API stamps `deletionRequestedAt` before
    // queueing), or one whose Users item is already gone (a later step's
    // re-run).
    (await isLiveUser(userId))
  ) {
    return 'refused';
  }

  if (step !== 'lists') {
    await deleteNotifications(userId);
  }

  if (step === 'data') {
    // The stored sign-ins first: they are the most sensitive data held
    const connections = await deleteConnections(userId, hasTime);
    if (connections === 'continue') {
      return connections;
    }
    const follows = await deleteFollows(userId, hasTime);
    return follows === 'continue' ? follows : deleteWatched(userId, hasTime);
  }

  if (step === 'sweep') {
    // A link that landed during the window would otherwise be left behind
    const connections = await deleteConnections(userId, hasTime);
    if (connections === 'continue') {
      return connections;
    }
    // A follow made during the window would otherwise be left behind
    const follows = await deleteFollows(userId, hasTime);
    if (follows === 'continue') {
      return follows;
    }
    const watched = await deleteWatched(userId, hasTime);
    if (watched === 'continue') {
      return watched;
    }
    // A sign-in during the window would otherwise be left behind
    const signIns = await deleteSignIns(userId, hasTime);
    if (signIns === 'continue') {
      return signIns;
    }
    await deleteAppleSignIn(userId);
    await deletePasskeys(userId);
    return deleteLists(userId, hasTime);
  }

  const lists = await deleteLists(userId, hasTime);
  if (lists === 'continue') {
    return lists;
  }
  const signIns = await deleteSignIns(userId, hasTime);
  if (signIns === 'continue') {
    return signIns;
  }
  await deleteExistingCacheItems(userCacheKeys(userId, new Date()));
  await deleteAppleSignIn(userId);
  await deletePasskeys(userId);
  await deleteClaims(userId);
  await client.send(
    new DeleteItemCommand({
      // Only a user who asked for it (a re-run finds nothing to delete)
      ConditionExpression:
        'attribute_not_exists(pk) OR attribute_exists(deletionRequestedAt)',
      Key: marshall({ pk: userKey(userId) }),
      TableName: Resource.Users.name,
    }),
  );
  return 'done';
};
