import {
  DeleteItemCommand,
  GetItemCommand,
  QueryCommand,
  TransactionCanceledException,
  TransactWriteItemsCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { type User, UserSchema, type WatchProvider } from '@tvseri.es/schemas';
import { DAY_MS, handleClaimKey, userKey, usernameKey } from '@tvseri.es/utils';
import { Resource } from 'sst';
import * as v from 'valibot';
import { readWatchProviders } from '@/lib/watchProviders';
import client from '../client';
import { isConditionFailure, writeIf } from '../conditional';

/**
 * Internal fields on the user item (a pending account deletion, the
 * watched-status re-check). Never part of a public user response.
 */
export type UserActivity = Readonly<{
  /** Set when the user asked to delete their account (epoch ms) */
  deletionRequestedAt?: number;
  /** ISO date of the last watch activity, written at most once a day */
  lastActiveAt?: string;
  /** ISO date of the last on-visit watched-status re-check */
  lastRecheckAt?: string;
  /**
   * When the member's connected services were first put in their list
   * (`keepLinkedServices`): once, as every write since keeps them there
   */
  linkedServicesKeptAt?: string;
}>;

export type UserRecord = Readonly<User & UserActivity>;

/** Constant hash key of the sparse `active` index (activePk) */
export const ACTIVE_PK = 'ACTIVE';
export const ACTIVE_INDEX = 'active';

// The user id is the table's hash key: a GetItem, not a Query
const getUserItem = async (userId: string, consistent = false) => {
  const result = await client.send(
    new GetItemCommand({
      ConsistentRead: consistent,
      Key: marshall({ pk: userKey(userId) }),
      TableName: Resource.Users.name,
    }),
  );
  return result.Item;
};

const queryUsernameItem = async (username: string) => {
  const result = await client.send(
    new QueryCommand({
      ExpressionAttributeValues: marshall({ ':value': usernameKey(username) }),
      IndexName: 'gsi2',
      KeyConditionExpression: 'gsi2pk = :value',
      TableName: Resource.Users.name,
    }),
  );
  return result.Items?.[0];
};

export const findUser = async (
  input:
    | { userId: string; username?: never; consistent?: boolean }
    | { userId?: never; username: string; consistent?: never },
): Promise<UserRecord | null> => {
  const item =
    input.userId !== undefined
      ? await getUserItem(input.userId, input.consistent)
      : await queryUsernameItem(input.username);

  if (!item) {
    return null;
  }

  const user = unmarshall(item) as UserRecord;
  const {
    appConnectedAt,
    country,
    deletionRequestedAt,
    firstSyncClosedAt,
    id,
    createdAt,
    updatedAt,
    usernameChosenAt,
    welcomeDismissedAt,
    welcomeSeenAt,
    email,
    followerCount,
    followingCount,
    lastActiveAt,
    lastImport,
    lastRecheckAt,
    linkedServicesKeptAt,
    name,
    role,
    username,
    version,
    watchProviders,
  } = user;

  return {
    appConnectedAt,
    country,
    createdAt,
    deletionRequestedAt,
    email,
    firstSyncClosedAt,
    followerCount,
    followingCount,
    id,
    lastActiveAt,
    lastImport,
    lastRecheckAt,
    linkedServicesKeptAt,
    name,
    role,
    updatedAt,
    username,
    usernameChosenAt,
    version,
    watchProviders: readWatchProviders(watchProviders),
    welcomeDismissedAt,
    welcomeSeenAt,
  };
};

export const splitUserRecord = ({
  deletionRequestedAt,
  lastActiveAt,
  lastRecheckAt,
  linkedServicesKeptAt,
  ...user
}: UserRecord): Readonly<{ user: User; activity: UserActivity }> => ({
  activity: {
    deletionRequestedAt,
    lastActiveAt,
    lastRecheckAt,
    linkedServicesKeptAt,
  },
  user,
});

/**
 * Delete account: stamps the request, which the queue checks before
 * deleting anything and which signs the user out of the API meanwhile.
 */
export const markDeletionRequested = async (userId: string, now: number) => {
  await client.send(
    new UpdateItemCommand({
      ConditionExpression: 'attribute_exists(pk)',
      ExpressionAttributeValues: marshall({ ':now': now }),
      Key: marshall({ pk: userKey(userId) }),
      TableName: Resource.Users.name,
      UpdateExpression:
        'SET deletionRequestedAt = if_not_exists(deletionRequestedAt, :now)',
    }),
  );
};

/**
 * The account is there and nobody asked to delete it (a strong read). Work
 * that arrives late for a deleted account, such as a redriven message, must
 * not write the user's data back.
 */
export const isLiveUser = async (userId: string): Promise<boolean> => {
  const { Item } = await client.send(
    new GetItemCommand({
      ConsistentRead: true,
      Key: marshall({ pk: userKey(userId) }),
      ProjectionExpression: 'pk, deletionRequestedAt',
      TableName: Resource.Users.name,
    }),
  );
  return Boolean(Item) && !Item?.deletionRequestedAt;
};

/** Takes the request back when starting the deletion failed (the user can retry) */
export const clearDeletionRequested = async (userId: string) => {
  await client.send(
    new UpdateItemCommand({
      ConditionExpression: 'attribute_exists(pk)',
      Key: marshall({ pk: userKey(userId) }),
      TableName: Resource.Users.name,
      UpdateExpression: 'REMOVE deletionRequestedAt',
    }),
  );
};

/**
 * Records watch activity: sets `lastActiveAt` (and the sparse `active` index
 * key), at most once a day per user. Leaves `updatedAt` alone: that's the
 * optimistic lock for profile updates (`updateUser`).
 *
 * Returns false when the user was already marked within the last day, or
 * doesn't exist.
 */
export const markUserActive = async (userId: string): Promise<boolean> => {
  const now = Date.now();

  return writeIf(
    new UpdateItemCommand({
      ConditionExpression:
        'attribute_exists(pk) AND (attribute_not_exists(lastActiveAt) OR lastActiveAt < :dayAgo)',
      ExpressionAttributeValues: marshall({
        ':active': ACTIVE_PK,
        ':dayAgo': new Date(now - DAY_MS).toISOString(),
        ':now': new Date(now).toISOString(),
      }),
      Key: marshall({ pk: userKey(userId) }),
      TableName: Resource.Users.name,
      UpdateExpression: 'SET lastActiveAt = :now, activePk = :active',
    }),
  );
};

/**
 * The on-visit re-check, for a user with no watch and no re-check since
 * `since`. The condition repeats the staleness check, so concurrent requests
 * can't both claim it. True when this caller claimed it (and should queue the
 * re-check).
 */
export const claimWatchedStatusRecheck = async (
  userId: string,
  since: Date,
): Promise<boolean> => {
  return writeIf(
    new UpdateItemCommand({
      ConditionExpression:
        'attribute_exists(pk) AND (attribute_not_exists(lastActiveAt) OR lastActiveAt < :since) AND (attribute_not_exists(lastRecheckAt) OR lastRecheckAt < :since)',
      ExpressionAttributeValues: marshall({
        ':now': new Date().toISOString(),
        ':since': since.toISOString(),
      }),
      Key: marshall({ pk: userKey(userId) }),
      TableName: Resource.Users.name,
      UpdateExpression: 'SET lastRecheckAt = :now',
    }),
  );
};

/**
 * Frees a user's name (after a rename, with the account): its claim is
 * deleted only when it names this user; another user's stays. Throws on anything but that condition.
 */
export const releaseHandleClaim = async (username: string, userId: string) => {
  await writeIf(
    new DeleteItemCommand({
      ConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: marshall({ ':userId': userId }),
      Key: marshall({ pk: handleClaimKey(username) }),
      TableName: Resource.Users.name,
    }),
  );
};

/** A profile update that lost a race with another one (its version moved) */
export class ProfileUpdateConflictError extends Error {
  override name = 'ProfileUpdateConflictError';
}

export const updateUser = async (
  user: User,
  updates: Readonly<{
    country?: string;
    username?: string;
    name?: string;
    watchProviders?: WatchProvider[];
  }>,
): Promise<User> => {
  if (updates.username) {
    const existingUser = await findUser({ username: updates.username });
    if (existingUser && existingUser.id !== user.id) {
      throw new Error('UsernameAlreadyTaken');
    }
  }

  const updateExpressions: string[] = [];
  const expressionAttributeNames: Record<string, string> = {};
  const values: Record<string, string | number | WatchProvider[]> = {};

  const now = new Date().toISOString();
  values[':updatedAt'] = now;
  updateExpressions.push('updatedAt = :updatedAt');
  // A name or username edit must not overwrite one made on another device
  // since this user was read. The services list and the country are sent
  // whole, so the latest save wins: the auth's read of the user is
  // eventually consistent, and checking it would refuse a quick second save
  // as if it clashed with the first.
  const guarded = updates.username !== undefined || updates.name !== undefined;
  if (guarded) {
    values[':lastUpdatedAt'] = user.updatedAt || user.createdAt;
  }

  if (updates.username) {
    values[':username'] = updates.username;
    values[':newUsernameIndex'] = usernameKey(updates.username);
    updateExpressions.push('username = :username');
    updateExpressions.push('gsi2pk = :newUsernameIndex');
    // The setup's username step: a change counts, as keeping one does
    values[':chosenAt'] = Date.now();
    updateExpressions.push(
      'usernameChosenAt = if_not_exists(usernameChosenAt, :chosenAt)',
    );
  }

  if (updates.name) {
    values[':name'] = updates.name;
    expressionAttributeNames['#fullName'] = 'name';
    updateExpressions.push('#fullName = :name');
  }

  if (updates.country) {
    values[':country'] = updates.country;
    updateExpressions.push('country = :country');
  }

  if (updates.watchProviders) {
    values[':watchProviders'] = updates.watchProviders;
    updateExpressions.push('watchProviders = :watchProviders');
  }

  const update = {
    // Only an existing user: a request still on its way when the account was
    // deleted must not write a new, partial item
    ConditionExpression: guarded
      ? 'attribute_exists(pk) AND (updatedAt = :lastUpdatedAt OR attribute_not_exists(updatedAt))'
      : 'attribute_exists(pk)',
    ExpressionAttributeValues: marshall(values),
    Key: marshall({ pk: userKey(user.id) }),
    TableName: Resource.Users.name,
    UpdateExpression: `SET ${updateExpressions.join(', ')}`,
    ...(Object.keys(expressionAttributeNames).length > 0 && {
      ExpressionAttributeNames: expressionAttributeNames,
    }),
  };
  const newUsername =
    updates.username && updates.username !== user.username
      ? updates.username
      : undefined;

  try {
    if (newUsername) {
      // The name's claim and the user in one transaction: two people who
      // pick the same free name at once can't both get it (the lookup above
      // reads an index that can lag).
      await client.send(
        new TransactWriteItemsCommand({
          TransactItems: [
            {
              Put: {
                ConditionExpression:
                  'attribute_not_exists(pk) OR userId = :userId',
                ExpressionAttributeValues: marshall({ ':userId': user.id }),
                Item: marshall({
                  pk: handleClaimKey(newUsername),
                  userId: user.id,
                }),
                TableName: Resource.Users.name,
              },
            },
            { Update: update },
          ],
        }),
      );
    } else {
      await client.send(new UpdateItemCommand(update));
    }
  } catch (error) {
    if (
      error instanceof TransactionCanceledException &&
      error.CancellationReasons?.[0]?.Code === 'ConditionalCheckFailed'
    ) {
      throw new Error('UsernameAlreadyTaken');
    }
    if (
      isConditionFailure(error) ||
      error instanceof TransactionCanceledException
    ) {
      throw new ProfileUpdateConflictError(
        "Looks like you're updating your profile on another device. Please try again.",
      );
    }
    throw error;
  }

  // Best effort: a leftover claim only keeps a generated handle from coming
  // up again
  if (newUsername && user.username) {
    await releaseHandleClaim(user.username, user.id).catch((error: unknown) => {
      console.error('[ERROR] Failed to release a username claim', error);
    });
  }

  return {
    ...user,
    ...updates,
    updatedAt: now,
    ...(updates.username && {
      usernameChosenAt: user.usernameChosenAt ?? Number(values[':chosenAt']),
    }),
  };
};

/**
 * The welcome's, Finish setting up's and the first sync's stamps, by what
 * the member did
 */
const WELCOME_STAMPS = {
  appConnected: 'appConnectedAt',
  dismissed: 'welcomeDismissedAt',
  firstSyncClosed: 'firstSyncClosedAt',
  seen: 'welcomeSeenAt',
  usernameChosen: 'usernameChosenAt',
} as const;

const WelcomeStampsSchema = v.pick(UserSchema, [
  'usernameChosenAt',
  'welcomeDismissedAt',
  'welcomeSeenAt',
]);

export type WelcomeStamps = Readonly<v.InferOutput<typeof WelcomeStampsSchema>>;

/**
 * Stamps what the member did in the welcome, each the first time only (a
 * later call keeps the first time), but for `firstSyncClosed`, whose latest
 * time says which first syncs it closed; `dismissed: false` (Undo on Home's
 * setup card) takes the dismissal away. Never rewrites the item or bumps
 * `updatedAt`, so a profile save in another tab doesn't clash with it.
 * Returns every stamp stored, the earlier ones too; null when the user is
 * gone.
 */
export const stampWelcome = async (
  userId: string,
  done: Readonly<{
    appConnected?: true;
    dismissed?: boolean;
    firstSyncClosed?: true;
    seen?: true;
    usernameChosen?: true;
  }>,
  now: number,
): Promise<WelcomeStamps | null> => {
  const fields = (Object.keys(WELCOME_STAMPS) as Array<keyof typeof done>)
    .filter((key) => done[key])
    .map((key) => WELCOME_STAMPS[key]);
  const undo = done.dismissed === false;
  // DynamoDB refuses an empty SET: nothing done only reads what is stored
  if (fields.length === 0 && !undo) {
    const user = await findUser({ consistent: true, userId });
    return user ? v.parse(WelcomeStampsSchema, user) : null;
  }
  try {
    const result = await client.send(
      new UpdateItemCommand({
        ConditionExpression: 'attribute_exists(pk)',
        ...(fields.length > 0 && {
          ExpressionAttributeValues: marshall({ ':now': now }),
        }),
        Key: marshall({ pk: userKey(userId) }),
        // The whole item back at no read cost: the stamps made before this
        // call are the answer's too
        ReturnValues: 'ALL_NEW',
        TableName: Resource.Users.name,
        UpdateExpression: [
          fields.length > 0 &&
            `SET ${fields
              .map((field) =>
                field === WELCOME_STAMPS.firstSyncClosed
                  ? `${field} = :now`
                  : `${field} = if_not_exists(${field}, :now)`,
              )
              .join(', ')}`,
          undo && `REMOVE ${WELCOME_STAMPS.dismissed}`,
        ]
          .filter(Boolean)
          .join(' '),
      }),
    );
    return v.parse(
      WelcomeStampsSchema,
      result.Attributes ? unmarshall(result.Attributes) : {},
    );
  } catch (error) {
    if (isConditionFailure(error)) {
      return null;
    }
    throw error;
  }
};

/**
 * Finish setting up's history part, done for good (owner rule 16 Dec 2026):
 * stamped when the member connects an app (a sync or Plex), and when they
 * disconnect one they connected before the stamp existed. No write once
 * the member read with the request has it.
 */
export const stampAppConnected = async (
  user: Readonly<{ appConnectedAt?: number; id: string }>,
): Promise<void> => {
  if (user.appConnectedAt === undefined) {
    await stampWelcome(user.id, { appConnected: true }, Date.now());
  }
};
