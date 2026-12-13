import { GetItemCommand, UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { RoleSchema } from '@tvseri.es/schemas';
import { passkeyClaimKey, passkeysKey, userKey } from '@tvseri.es/utils';
import { readStoredPasskeys } from '@tvseri.es/utils/passkeys';
import { Resource } from 'sst';

import type { PasskeyAccounts } from '../passkeys/signIn';
import client from './client';

/**
 * A sign-in's share of the passkeys the API adds (apps/api/src/lib/db/passkeys.ts):
 * the claim and the account's passkeys item read strongly consistent, so a
 * passkey added or removed a moment ago counts, and the counter and last
 * use moved on each sign-in.
 */

const getItem = async (pk: string) => {
  const { Item } = await client.send(
    new GetItemCommand({
      ConsistentRead: true,
      Key: marshall({ pk }),
      TableName: Resource.AuthUsers.name,
    }),
  );
  return Item ? unmarshall(Item) : undefined;
};

const isConditionFailure = (error: unknown) =>
  error instanceof Error && error.name === 'ConditionalCheckFailedException';

export const passkeyAccounts: PasskeyAccounts = {
  async find(id) {
    const userId = (await getItem(passkeyClaimKey(id)))?.userId;
    if (typeof userId !== 'string') {
      return undefined;
    }
    const passkey = readStoredPasskeys(
      (await getItem(passkeysKey(userId)))?.credentials,
    ).get(id);
    return passkey && { passkey, userId };
  },

  async findUser(userId) {
    const user = await getItem(userKey(userId));
    if (!user || user.deletionRequestedAt) {
      return null;
    }
    const role = RoleSchema['~standard'].validate(user.role);
    return {
      id: userId,
      role: !(role instanceof Promise) && !role.issues ? role.value : 'user',
    };
  },

  async recordUse(userId, id, { at, from, to }) {
    try {
      await client.send(
        new UpdateItemCommand({
          ConditionExpression: 'credentials.#id.#counter = :from',
          ExpressionAttributeNames: {
            '#counter': 'counter',
            '#id': id,
            '#lastUsedAt': 'lastUsedAt',
          },
          ExpressionAttributeValues: marshall({
            ':at': at,
            ':from': from,
            ':to': to,
          }),
          Key: marshall({ pk: passkeysKey(userId) }),
          TableName: Resource.AuthUsers.name,
          UpdateExpression:
            'SET credentials.#id.#counter = :to, credentials.#id.#lastUsedAt = :at',
        }),
      );
      return true;
    } catch (error) {
      if (isConditionFailure(error)) {
        return false;
      }
      throw error;
    }
  },
};
