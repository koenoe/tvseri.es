import {
  ConditionalCheckFailedException,
  GetItemCommand,
  PutItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { appleClaimKey, appleTokensKey } from '@tvseri.es/utils';
import { APPLE_SEAL_SERVICE } from '@tvseri.es/utils/apple';
import { encryptSecret } from '@tvseri.es/utils/sealedSecret';
import { Resource } from 'sst';

import type { AppleAccounts } from '../apple/accounts';
import type { KeepAppleToken } from '../apple/complete';
import client from './client';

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

/** The user an Apple ID's claim names (`APPLE#<sub>`) */
export const findAppleClaim: AppleAccounts['findClaim'] = async (sub) => {
  const userId = (await getItem(appleClaimKey(sub)))?.userId;
  return typeof userId === 'string' ? userId : undefined;
};

/**
 * Claims an Apple ID for a user: only a new claim, or one that still names
 * `replacing` (a user since deleted), so two sign-ins can't both claim it.
 */
export const claimApple: AppleAccounts['claim'] = async (
  sub,
  userId,
  replacing,
) => {
  try {
    await client.send(
      new PutItemCommand({
        ConditionExpression: replacing
          ? 'attribute_not_exists(pk) OR userId = :replacing'
          : 'attribute_not_exists(pk)',
        ...(replacing && {
          ExpressionAttributeValues: marshall({ ':replacing': replacing }),
        }),
        Item: marshall({ pk: appleClaimKey(sub), userId }),
        TableName: Resource.AuthUsers.name,
      }),
    );
    return true;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) {
      return false;
    }
    throw error;
  }
};

/**
 * Keeps the newest Apple refresh token per client it was issued to (the
 * website's Services ID, the app's bundle id), sealed under the user, on one
 * item per user (`APPLE_TOKENS#<userId>`), which account deletion reads to
 * revoke them. Only the auth service writes it, a sign-in at a time.
 */
export const keepAppleToken: KeepAppleToken = async ({
  clientId,
  refreshToken,
  sub,
  userId,
}) => {
  const pk = appleTokensKey(userId);
  const kept = (await getItem(pk))?.tokens;
  const sealed = await encryptSecret(userId, APPLE_SEAL_SERVICE, refreshToken);
  await client.send(
    new PutItemCommand({
      Item: marshall({
        pk,
        sub,
        tokens: {
          ...(typeof kept === 'object' && kept !== null ? kept : {}),
          [clientId]: sealed,
        },
        updatedAt: new Date().toISOString(),
      }),
      TableName: Resource.AuthUsers.name,
    }),
  );
};
