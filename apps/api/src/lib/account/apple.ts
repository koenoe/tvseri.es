import { DeleteItemCommand, GetItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { appleClaimKey, appleTokensKey } from '@tvseri.es/utils';
import {
  APPLE_REVOKE_URL,
  APPLE_SEAL_SERVICE,
  type AppleKey,
  appleKeyFrom,
  createAppleClientSecrets,
} from '@tvseri.es/utils/apple';
import { decryptSecret } from '@tvseri.es/utils/sealedSecret';
import { Resource } from 'sst';

import client from '@/lib/db/client';
import { writeIf } from '@/lib/db/conditional';

const TIMEOUT_MS = 5000;

/** Apple's answer to one revoke: done, or worth another try later */
type Revoked = 'done' | 'retry';

export type AppleRevoke = (
  clientId: string,
  refreshToken: string,
) => Promise<Revoked>;

/**
 * Revokes one Apple refresh token at Apple (`/auth/revoke`), as Apple asks
 * of an app whose account is deleted. A 200 is done (also for a token
 * already revoked); a 5xx or no answer is tried again with the step. Any
 * other refusal (our client secret or id refused) won't change by trying
 * again: it is logged loud (an alarm, infra/deleteAccount.ts) and the
 * deletion goes on, so it is never stranded. Without Apple's key on this
 * stage there's nothing to revoke with: the same.
 */
export function createAppleRevoke(
  key: AppleKey | undefined,
  // Looked up per call: the revoke is kept for the container's life
  fetcher: typeof fetch = (...args) => fetch(...args),
): AppleRevoke {
  const secrets = key && createAppleClientSecrets(key);
  return async (clientId, refreshToken) => {
    if (!secrets) {
      console.error('APPLE REVOKE FAILED', {
        clientId,
        reason: 'Sign in with Apple is not configured',
      });
      return 'done';
    }
    let res: Response;
    try {
      res = await fetcher(APPLE_REVOKE_URL, {
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: secrets(clientId),
          token: refreshToken,
          token_type_hint: 'refresh_token',
        }),
        method: 'POST',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return 'retry';
    }
    if (res.ok) {
      return 'done';
    }
    if (res.status >= 500 || res.status === 429) {
      return 'retry';
    }
    console.error('APPLE REVOKE FAILED', { clientId, status: res.status });
    return 'done';
  };
}

let revokeFromResources: AppleRevoke | undefined;

/** The stage's own Apple key, read once per container */
const stageRevoke = (): AppleRevoke => {
  revokeFromResources ??= createAppleRevoke(
    appleKeyFrom({
      keyId: Resource.AppleKeyId.value,
      privateKeyBase64: Resource.ApplePrivateKeyBase64.value,
    }),
  );
  return revokeFromResources;
};

/**
 * The account's Sign in with Apple: every Apple token it holds revoked (the
 * auth service keeps them sealed, `APPLE_TOKENS#<userId>`), then its Apple
 * ID's claim released (only if it still names this user) so that Apple ID
 * can sign up again, then the tokens item. Throws when Apple should be asked
 * again, so the step retries with nothing deleted yet.
 */
export async function deleteAppleSignIn(
  userId: string,
  revoke: AppleRevoke = stageRevoke(),
): Promise<void> {
  const { Item } = await client.send(
    new GetItemCommand({
      ConsistentRead: true,
      Key: marshall({ pk: appleTokensKey(userId) }),
      TableName: Resource.Users.name,
    }),
  );
  if (!Item) {
    return;
  }
  const { sub, tokens } = unmarshall(Item);
  const sealed =
    typeof tokens === 'object' && tokens !== null
      ? Object.entries(tokens as Record<string, unknown>)
      : [];

  for (const [clientId, secret] of sealed) {
    let refreshToken: string;
    try {
      refreshToken = await decryptSecret(
        userId,
        APPLE_SEAL_SERVICE,
        String(secret),
      );
    } catch (error) {
      // A seal that doesn't open never will
      console.error('APPLE REVOKE FAILED', { clientId, error });
      continue;
    }
    if ((await revoke(clientId, refreshToken)) === 'retry') {
      throw new Error(`Apple revoke for ${clientId}: try again later`);
    }
  }

  if (typeof sub === 'string' && sub) {
    await writeIf(
      new DeleteItemCommand({
        ConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: marshall({ ':userId': userId }),
        Key: marshall({ pk: appleClaimKey(sub) }),
        TableName: Resource.Users.name,
      }),
    );
  }
  await client.send(
    new DeleteItemCommand({
      Key: marshall({ pk: appleTokensKey(userId) }),
      TableName: Resource.Users.name,
    }),
  );
}
