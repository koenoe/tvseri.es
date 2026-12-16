import { GetItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { Resource } from 'sst';
import client from './client';

/** One item of the Users table, read strongly consistent */
export const getItem = async (pk: string) => {
  const { Item } = await client.send(
    new GetItemCommand({
      ConsistentRead: true,
      Key: marshall({ pk }),
      TableName: Resource.AuthUsers.name,
    }),
  );
  return Item ? unmarshall(Item) : undefined;
};
