import {
  type TransactWriteItem,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type { WatchingNow } from '@tvseri.es/schemas';
import { Resource } from 'sst';

import { batchGet } from './batch';
import client from './client';
import { writeIf } from './conditional';
import { userPk, WATCHING_NOW_SK } from './list/keys';

/**
 * What a member is watching now, stored for the people who read it (Circle,
 * the follow lists), in one item of their Lists partition: no GSI keys, so
 * no list index sees it, and delete account removes it with the partition.
 *
 * `rev` counts the writes to what the answer is worked out from (In
 * progress, prefs, watch summaries): every writer of those adds 1 after its
 * write (`watchingNowChanged`). An answer is stored with the `rev` read
 * before its inputs were read, and only while `rev` is still that, so an
 * answer from before a write can never be stored, or kept, after it.
 */

export type StoredWatchingNow = Readonly<{
  /** Writes to the inputs so far; absent counts as 0 */
  rev: number;
  /** The stored answer: the `rev` it was worked out at, and until when it holds */
  answer?: Readonly<{
    rev: number;
    until: number;
    watching: WatchingNow | null;
  }>;
}>;

const keyOf = (userId: string) => ({
  pk: userPk(userId),
  sk: WATCHING_NOW_SK,
});

const BUMP = {
  ExpressionAttributeValues: marshall({ ':one': 1 }),
  UpdateExpression: 'ADD rev :one',
} as const;

/** After a write to In progress, the prefs or the watch summaries */
export const watchingNowChanged = async (userId: string) => {
  await client.send(
    new UpdateItemCommand({
      ...BUMP,
      Key: marshall(keyOf(userId)),
      TableName: Resource.Lists.name,
    }),
  );
};

/** `watchingNowChanged` as part of a transaction that writes In progress */
export const watchingNowChangedItem = (userId: string): TransactWriteItem => ({
  Update: {
    ...BUMP,
    Key: marshall(keyOf(userId)),
    TableName: Resource.Lists.name,
  },
});

type Item = Readonly<{
  pk: string;
  rev?: number;
  until?: number;
  valueRev?: number;
  watching?: WatchingNow | null;
}>;

const toStored = (item: Item): StoredWatchingNow => ({
  rev: item.rev ?? 0,
  ...(item.valueRev !== undefined &&
    item.until !== undefined &&
    item.watching !== undefined && {
      answer: {
        rev: item.valueRev,
        until: item.until,
        watching: item.watching,
      },
    }),
});

/** Many members' stored items in one BatchGetItem (per 100); none stored is absent */
export const readWatchingNowItems = async (
  userIds: ReadonlyArray<string>,
  { consistent = false }: Readonly<{ consistent?: boolean }> = {},
): Promise<ReadonlyMap<string, StoredWatchingNow>> => {
  const byPk = new Map(userIds.map((id) => [userPk(id), id]));
  const items = await batchGet(
    Resource.Lists.name,
    userIds.map((id) => marshall(keyOf(id))),
    {
      ...(consistent && { ConsistentRead: true }),
      ExpressionAttributeNames: { '#until': 'until' },
      ProjectionExpression: 'pk, rev, valueRev, watching, #until',
    },
  );
  return new Map(
    items.flatMap((raw) => {
      const item = unmarshall(raw) as Item;
      const userId = byPk.get(item.pk);
      return userId ? [[userId, toStored(item)] as const] : [];
    }),
  );
};

/**
 * Stores an answer worked out from inputs read after `rev` was: false when a
 * write came in between (the answer may be out of date, so it isn't kept)
 */
export const storeWatchingNow = (
  userId: string,
  rev: number,
  answer: Readonly<{ until: number; watching: WatchingNow | null }>,
): Promise<boolean> =>
  writeIf(
    new UpdateItemCommand({
      ConditionExpression:
        rev === 0 ? 'attribute_not_exists(rev)' : 'rev = :rev',
      ExpressionAttributeNames: { '#until': 'until' },
      ExpressionAttributeValues: marshall({
        ':rev': rev,
        ':until': answer.until,
        ':watching': answer.watching,
      }),
      Key: marshall(keyOf(userId)),
      TableName: Resource.Lists.name,
      UpdateExpression:
        'SET valueRev = :rev, watching = :watching, #until = :until',
    }),
  );
