import {
  DeleteItemCommand,
  GetItemCommand,
  TransactWriteItemsCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { passkeyClaimKey, passkeysKey } from '@tvseri.es/utils';
import {
  PASSKEY_LIMIT,
  readStoredPasskeys,
  type StoredPasskey,
  storedPasskeyItem,
} from '@tvseri.es/utils/passkeys';
import { Resource } from 'sst';

import client from './client';
import { transactIf, writeIf } from './conditional';

/**
 * A user's passkeys in the Users table (`usersTable.ts` in
 * `@tvseri.es/utils`): one item per user with every passkey by credential
 * id, and a claim per credential, so a sign-in finds the account and one
 * passkey never belongs to two. The auth service reads both and moves a
 * passkey's counter and last use on each sign-in.
 */

const key = (userId: string) => marshall({ pk: passkeysKey(userId) });

export type UserPasskeys = Readonly<{
  passkeys: ReadonlyMap<string, StoredPasskey>;
  /** The challenge of an add in progress, until it's used or expires */
  challenge?: Readonly<{ value: string; expiresAt: number }>;
}>;

export const readPasskeys = async (userId: string): Promise<UserPasskeys> => {
  const { Item } = await client.send(
    new GetItemCommand({
      ConsistentRead: true,
      Key: key(userId),
      TableName: Resource.Users.name,
    }),
  );
  const item = Item ? unmarshall(Item) : {};
  const { challenge, challengeExpiresAt } = item;
  return {
    passkeys: readStoredPasskeys(item.credentials),
    ...(typeof challenge === 'string' &&
      typeof challengeExpiresAt === 'number' && {
        challenge: { expiresAt: challengeExpiresAt, value: challenge },
      }),
  };
};

/** Keeps the challenge of a new add, replacing any earlier one */
export const keepPasskeyChallenge = async (
  userId: string,
  challenge: Readonly<{ value: string; expiresAt: number }>,
) => {
  await client.send(
    new UpdateItemCommand({
      ExpressionAttributeValues: marshall({
        ':challenge': challenge.value,
        ':empty': {},
        ':expiresAt': challenge.expiresAt,
        ':userId': userId,
      }),
      Key: key(userId),
      TableName: Resource.Users.name,
      UpdateExpression:
        'SET challenge = :challenge, challengeExpiresAt = :expiresAt, userId = :userId, credentials = if_not_exists(credentials, :empty)',
    }),
  );
};

/**
 * Takes the add's challenge away, only while it's still the one read: an
 * answer can use it once, and two answers can't both
 */
export const usePasskeyChallenge = (userId: string, value: string) =>
  writeIf(
    new UpdateItemCommand({
      ConditionExpression: 'challenge = :challenge',
      ExpressionAttributeValues: marshall({ ':challenge': value }),
      Key: key(userId),
      TableName: Resource.Users.name,
      UpdateExpression: 'REMOVE challenge, challengeExpiresAt',
    }),
  );

/**
 * Adds a checked passkey: its claim (only a new one) and its entry (below
 * the limit) together. 'taken': the passkey is on an account already;
 * 'full': the account has its limit.
 */
export const addPasskey = async (
  userId: string,
  id: string,
  passkey: StoredPasskey,
): Promise<'added' | 'full' | 'taken'> => {
  const failed = await transactIf(
    new TransactWriteItemsCommand({
      TransactItems: [
        {
          Put: {
            ConditionExpression: 'attribute_not_exists(pk)',
            Item: marshall({ pk: passkeyClaimKey(id), userId }),
            TableName: Resource.Users.name,
          },
        },
        {
          Update: {
            ConditionExpression:
              'attribute_not_exists(credentials.#id) AND size(credentials) < :limit',
            ExpressionAttributeNames: { '#id': id },
            ExpressionAttributeValues: marshall({
              ':limit': PASSKEY_LIMIT,
              ':passkey': storedPasskeyItem(passkey),
            }),
            Key: key(userId),
            TableName: Resource.Users.name,
            UpdateExpression: 'SET credentials.#id = :passkey',
          },
        },
      ],
    }),
  );
  if (!failed) {
    return 'added';
  }
  return failed[0]?.failed ? 'taken' : 'full';
};

/** False when the account has no such passkey */
export const renamePasskey = (userId: string, id: string, name: string) =>
  writeIf(
    new UpdateItemCommand({
      ConditionExpression: 'attribute_exists(credentials.#id)',
      ExpressionAttributeNames: { '#id': id, '#name': 'name' },
      ExpressionAttributeValues: marshall({ ':name': name }),
      Key: key(userId),
      TableName: Resource.Users.name,
      UpdateExpression: 'SET credentials.#id.#name = :name',
    }),
  );

/**
 * False when the account has no such passkey; its claim goes with it. A
 * claim already gone (a half-finished cleanup) doesn't keep the passkey on
 * the account; one naming another account does.
 */
export const removePasskey = async (userId: string, id: string) => {
  const failed = await transactIf(
    new TransactWriteItemsCommand({
      TransactItems: [
        {
          Update: {
            ConditionExpression: 'attribute_exists(credentials.#id)',
            ExpressionAttributeNames: { '#id': id },
            Key: key(userId),
            TableName: Resource.Users.name,
            UpdateExpression: 'REMOVE credentials.#id',
          },
        },
        {
          Delete: {
            ConditionExpression: 'attribute_not_exists(pk) OR userId = :userId',
            ExpressionAttributeValues: marshall({ ':userId': userId }),
            Key: marshall({ pk: passkeyClaimKey(id) }),
            TableName: Resource.Users.name,
          },
        },
      ],
    }),
  );
  return !failed;
};

/**
 * Account deletion: every passkey's claim (only while it names this user),
 * then the passkeys item. A re-run finds nothing left.
 */
export const deletePasskeys = async (userId: string) => {
  const { passkeys } = await readPasskeys(userId);
  for (const id of passkeys.keys()) {
    await writeIf(
      new DeleteItemCommand({
        ConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: marshall({ ':userId': userId }),
        Key: marshall({ pk: passkeyClaimKey(id) }),
        TableName: Resource.Users.name,
      }),
    );
  }
  await client.send(
    new DeleteItemCommand({
      Key: key(userId),
      TableName: Resource.Users.name,
    }),
  );
};
