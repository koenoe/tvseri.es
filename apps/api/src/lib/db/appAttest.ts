import { createHash } from 'node:crypto';
import {
  GetItemCommand,
  PutItemCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import {
  APP_ATTEST_CHALLENGE_LIFETIME_S,
  type AppAttestEnv,
  AppAttestEnvSchema,
} from '@tvseri.es/schemas';
import { Resource } from 'sst';
import * as v from 'valibot';

import type { VerifiedAttestation } from '@/lib/appAttest/verify';

import client from './client';
import { writeIf } from './conditional';

/**
 * App Attest's records, in the Connections table (infra/connections.ts):
 * - `ATTEST#KEY#{keyId}` / `KEY`: an attested key, one per install;
 * - `ATTEST#CHALLENGE#{hash}` / `USED`: a challenge already answered, kept
 *   past the challenge's own life so it can never be answered twice.
 * The challenge itself is the web's signed token, so asking for one writes
 * nothing: only an answer that passed Apple's checks does.
 */

const table = () => Resource.Connections.name;

/**
 * A key unused this long is dropped by TTL (an install long gone); every
 * assertion pushes it on. An install that comes back attests again.
 */
const KEY_LIFE_S = 400 * 24 * 60 * 60;

const keyOf = (keyId: string) =>
  marshall({ pk: `ATTEST#KEY#${keyId}`, sk: 'KEY' });

const seconds = (now: number) => Math.floor(now / 1000);

/**
 * Spends a challenge: false when it was spent already. By its hash, so the
 * key stays short whatever the challenge's length.
 */
export const spendChallenge = (challenge: string, now = Date.now()) =>
  writeIf(
    new PutItemCommand({
      ConditionExpression: 'attribute_not_exists(pk)',
      Item: marshall({
        pk: `ATTEST#CHALLENGE#${createHash('sha256').update(challenge).digest('base64url')}`,
        sk: 'USED',
        // A minute past its life, for a clock a little apart from the web's
        ttl: seconds(now) + APP_ATTEST_CHALLENGE_LIFETIME_S + 60,
      }),
      TableName: table(),
    }),
  );

/**
 * Keeps a newly attested key at counter 0. A key id already kept stays as
 * it is: Apple attests a key only once, so it is the same key.
 */
export const saveKey = async (
  keyId: string,
  key: VerifiedAttestation,
  now = Date.now(),
): Promise<void> => {
  await writeIf(
    new PutItemCommand({
      ConditionExpression: 'attribute_not_exists(pk)',
      Item: marshall(
        {
          ...unmarshall(keyOf(keyId)),
          bundleVersion: key.bundleVersion,
          counter: 0,
          createdAt: now,
          env: key.env,
          publicKey: key.publicKey,
          receipt: key.receipt,
          ttl: seconds(now) + KEY_LIFE_S,
          validationCategory: key.validationCategory,
        },
        { removeUndefinedValues: true },
      ),
      TableName: table(),
    }),
  );
};

const KeyItemSchema = v.object({
  counter: v.number(),
  env: AppAttestEnvSchema,
  publicKey: v.string(),
});

export type AttestedKey = Readonly<{
  counter: number;
  env: AppAttestEnv;
  publicKey: string;
}>;

/** The kept key, or null for one never attested (or dropped) */
export const readKey = async (keyId: string): Promise<AttestedKey | null> => {
  const { Item } = await client.send(
    new GetItemCommand({
      ConsistentRead: true,
      ExpressionAttributeNames: { '#counter': 'counter' },
      Key: keyOf(keyId),
      ProjectionExpression: '#counter, env, publicKey',
      TableName: table(),
    }),
  );
  if (!Item) {
    return null;
  }
  const parsed = v.safeParse(KeyItemSchema, unmarshall(Item));
  return parsed.success ? parsed.output : null;
};

/**
 * Moves the key's counter on to `counter`: false when another assertion
 * got there first (the counter never moves back or stays)
 */
export const advanceCounter = (
  keyId: string,
  counter: number,
  now = Date.now(),
) =>
  writeIf(
    new UpdateItemCommand({
      ConditionExpression: 'attribute_exists(pk) AND #counter < :counter',
      ExpressionAttributeNames: { '#counter': 'counter', '#ttl': 'ttl' },
      ExpressionAttributeValues: marshall({
        ':counter': counter,
        ':ttl': seconds(now) + KEY_LIFE_S,
      }),
      Key: keyOf(keyId),
      TableName: table(),
      UpdateExpression: 'SET #counter = :counter, #ttl = :ttl',
    }),
  );
