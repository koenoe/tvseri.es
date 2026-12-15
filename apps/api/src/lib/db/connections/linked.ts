import { QueryCommand } from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import {
  type ConnectionService,
  ConnectionServiceSchema,
} from '@tvseri.es/schemas';
import { Resource } from 'sst';
import * as v from 'valibot';

import client from '../client';
import { queryAll } from '../query';
import { connectionsPk, SERVICE_PREFIX } from './keys';

const LinkedItemSchema = v.object({ service: ConnectionServiceSchema });

/**
 * The services a member has connected, signed out or not: one Query on the
 * `SERVICE#` items of their partition, never the review lists beside them
 */
export const linkedServices = async (
  userId: string,
  /** A save right after a link must see it */
  consistent = false,
): Promise<ReadonlyArray<ConnectionService>> => {
  const items = await queryAll({
    ConsistentRead: consistent,
    ExpressionAttributeNames: { '#service': 'service' },
    ExpressionAttributeValues: marshall({
      ':pk': connectionsPk(userId),
      ':prefix': SERVICE_PREFIX,
    }),
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    ProjectionExpression: '#service',
    TableName: Resource.Connections.name,
  });
  return items.flatMap((item) => {
    const parsed = v.safeParse(LinkedItemSchema, item);
    return parsed.success ? [parsed.output.service] : [];
  });
};

/**
 * Whether the member has connected any streaming service, signed out or
 * not: one item read, however many they have. A connection is its
 * `SERVICE#` item (Disconnect deletes it) and nothing else has that prefix,
 * so no filter runs after the `Limit`; one page only, as `queryAll` would
 * page through the rest.
 */
export const hasLinkedService = async (userId: string): Promise<boolean> => {
  const { Items } = await client.send(
    new QueryCommand({
      ExpressionAttributeValues: marshall({
        ':pk': connectionsPk(userId),
        ':prefix': SERVICE_PREFIX,
      }),
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      Limit: 1,
      ProjectionExpression: 'sk',
      TableName: Resource.Connections.name,
    }),
  );
  return (Items?.length ?? 0) > 0;
};
