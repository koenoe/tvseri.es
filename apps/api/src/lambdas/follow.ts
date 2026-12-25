import type { AttributeValue } from '@aws-sdk/client-dynamodb';
import { UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { userKey } from '@tvseri.es/utils';
import type { DynamoDBStreamEvent } from 'aws-lambda';
import { Resource } from 'sst';

import { writeIf } from '@/lib/db/conditional';
import { addEvent } from '@/lib/db/notifications';
import { orLeaveOut } from '@/utils/orLeaveOut';

type FollowItem = {
  followerId: string;
  followingId: string;
};

const updateUserCount = async (
  userId: string,
  field: 'followerCount' | 'followingCount',
  delta: number,
) => {
  const command = new UpdateItemCommand({
    // Never create a Users item: a deleted account stays deleted
    ConditionExpression: 'attribute_exists(pk)',
    ExpressionAttributeNames: {
      '#field': field,
    },
    ExpressionAttributeValues: {
      ':delta': { N: delta.toString() },
      ':zero': { N: '0' },
    },
    Key: {
      pk: { S: userKey(userId) },
    },
    TableName: Resource.Users.name,
    UpdateExpression: 'SET #field = if_not_exists(#field, :zero) + :delta',
  });

  await writeIf(command);
};

/** Never fails the batch: its counters would be added again */
const tellNewFollower = ({ followerId, followingId }: FollowItem) =>
  orLeaveOut('Notify: follower', () =>
    addEvent(
      followingId,
      followerId,
      { followerId, kind: 'follower' },
      Date.now(),
    ),
  );

/**
 * A failing batch throws; the event source mapping bisects it and retries, then
 * sends it to the DLQ. Deltas applied before the failure are applied again on
 * retry (rare, accepted for the batching).
 */
export const handler = async (event: DynamoDBStreamEvent) => {
  // One counter update per user per batch, however many follows changed
  const followerCountChanges = new Map<string, number>();
  const followingCountChanges = new Map<string, number>();
  const newFollows: FollowItem[] = [];

  for (const record of event.Records) {
    // A MODIFY doesn't change who follows whom
    if (record.eventName !== 'INSERT' && record.eventName !== 'REMOVE') {
      continue;
    }

    const image = record.dynamodb?.NewImage ?? record.dynamodb?.OldImage;
    if (!image) {
      console.error('Missing dynamodb image data:', JSON.stringify(record));
      continue;
    }

    const followItem = unmarshall(
      image as Record<string, AttributeValue>,
    ) as FollowItem;

    const delta = record.eventName === 'INSERT' ? 1 : -1;
    if (delta === 1) {
      newFollows.push(followItem);
    }

    followerCountChanges.set(
      followItem.followingId,
      (followerCountChanges.get(followItem.followingId) || 0) + delta,
    );

    followingCountChanges.set(
      followItem.followerId,
      (followingCountChanges.get(followItem.followerId) || 0) + delta,
    );

    console.log(
      `[${record.eventName}] ${followItem.followerId} -> ${followItem.followingId}`,
    );
  }

  const followerUpdates = Array.from(followerCountChanges.entries())
    .filter(([, delta]) => delta !== 0)
    .map(([userId, delta]) => updateUserCount(userId, 'followerCount', delta));

  const followingUpdates = Array.from(followingCountChanges.entries())
    .filter(([, delta]) => delta !== 0)
    .map(([userId, delta]) => updateUserCount(userId, 'followingCount', delta));

  await Promise.all([...followerUpdates, ...followingUpdates]);
  await Promise.all(newFollows.map(tellNewFollower));

  console.log(
    `[COUNTS] Updated ${followerUpdates.length} followerCounts, ${followingUpdates.length} followingCounts`,
  );
};
