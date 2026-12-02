import {
  BatchGetItemCommand,
  BatchWriteItemCommand,
  PutItemCommand,
  QueryCommand,
  ScanCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import { describe, expect, it } from 'vitest';

import { batchGet, batchWrite } from '@/lib/db/batch';
import { db } from './db';

// The double must fail where DynamoDB fails, or tests pass on broken code
describe('in-memory DynamoDB double', () => {
  it('rejects reserved words used without a placeholder', async () => {
    await expect(
      db.send(
        new UpdateItemCommand({
          ExpressionAttributeValues: marshall({ ':s': 'Ended' }),
          Key: marshall({ pk: 'CACHE#x' }),
          TableName: 'Cache',
          UpdateExpression: 'SET status = :s',
        }),
      ),
    ).rejects.toThrow(/reserved keyword: status/);
  });

  it('leaves items without the index keys out of a GSI, and pages by Limit', async () => {
    db.seed('Watched', [
      { gsi2pk: 'U#W', gsi2sk: 1, pk: 'U', sk: 'a' },
      { gsi2pk: 'U#W', gsi2sk: 2, pk: 'U', sk: 'b' },
      { pk: 'U', sk: 'c' },
    ]);
    const query = (start?: Record<string, unknown>) =>
      db.send(
        new QueryCommand({
          ExclusiveStartKey: start as never,
          ExpressionAttributeValues: marshall({ ':pk': 'U#W' }),
          IndexName: 'gsi2',
          KeyConditionExpression: 'gsi2pk = :pk',
          Limit: 1,
          TableName: 'Watched',
        }),
      ) as Promise<{
        Items: unknown[];
        LastEvaluatedKey?: Record<string, unknown>;
      }>;
    const first = await query();
    expect(first.Items).toHaveLength(1);
    const second = await query(first.LastEvaluatedKey);
    expect(second.Items).toHaveLength(1);
    expect(second.LastEvaluatedKey).toBeUndefined();
  });

  it('pages on from a start key whose item is gone, as DynamoDB does', async () => {
    db.seed('Connections', [
      { pk: 'U', sk: 'E#1' },
      { pk: 'U', sk: 'E#3' },
    ]);
    const page = (await db.send(
      new QueryCommand({
        ExclusiveStartKey: marshall({ pk: 'U', sk: 'E#2' }),
        ExpressionAttributeValues: marshall({ ':pk': 'U' }),
        KeyConditionExpression: 'pk = :pk',
        TableName: 'Connections',
      }),
    )) as { Items: unknown[] };
    expect(page.Items).toEqual([marshall({ pk: 'U', sk: 'E#3' })]);
  });
  it('refuses an item over 400 KB, on a put and on an update', async () => {
    const big = 'x'.repeat(401 * 1024);
    await expect(
      db.send(
        new PutItemCommand({
          Item: marshall({ big, pk: 'U', sk: 'a' }),
          TableName: 'Connections',
        }),
      ),
    ).rejects.toThrow(/Item size has exceeded the maximum allowed size/);
    db.seed('Connections', [{ pk: 'U', sk: 'b' }]);
    await expect(
      db.send(
        new UpdateItemCommand({
          ExpressionAttributeValues: marshall({ ':big': big }),
          Key: marshall({ pk: 'U', sk: 'b' }),
          TableName: 'Connections',
          UpdateExpression: 'SET big = :big',
        }),
      ),
    ).rejects.toThrow(/Item size has exceeded the maximum allowed size/);
    expect(db.dump('Connections')).toEqual([{ pk: 'U', sk: 'b' }]);
  });

  it('ends a Query or Scan page at 1 MB read, before the filter', async () => {
    const blob = 'x'.repeat(300 * 1024);
    db.seed(
      'Connections',
      [1, 2, 3, 4, 5].map((n) => ({ blob, pk: 'U', sk: `E#${n}` })),
    );
    const first = (await db.send(
      new QueryCommand({
        ExpressionAttributeValues: marshall({ ':none': 'none', ':pk': 'U' }),
        FilterExpression: 'sk = :none',
        KeyConditionExpression: 'pk = :pk',
        TableName: 'Connections',
      }),
    )) as {
      Items: unknown[];
      LastEvaluatedKey?: unknown;
      ScannedCount: number;
    };
    expect(first.Items).toEqual([]);
    expect(first.ScannedCount).toBe(4);
    expect(first.LastEvaluatedKey).toEqual(marshall({ pk: 'U', sk: 'E#4' }));
    const scan = (await db.send(
      new ScanCommand({ TableName: 'Connections' }),
    )) as { LastEvaluatedKey?: unknown };
    expect(scan.LastEvaluatedKey).toBeDefined();
  });

  it('leaves part of a batch unprocessed when asked, and the batch helpers retry it', async () => {
    db.partialBatches = true;
    const keys = [1, 2, 3].map((n) => ({ pk: 'U', sk: `E#${n}` }));
    const written = (await db.send(
      new BatchWriteItemCommand({
        RequestItems: {
          Connections: keys.map((key) => ({
            PutRequest: { Item: marshall(key) },
          })),
        },
      }),
    )) as { UnprocessedItems: Record<string, unknown[]> };
    expect(written.UnprocessedItems.Connections).toHaveLength(1);
    const read = (await db.send(
      new BatchGetItemCommand({
        RequestItems: {
          Connections: { Keys: keys.map((key) => marshall(key)) },
        },
      }),
    )) as { UnprocessedKeys: Record<string, { Keys: unknown[] }> };
    expect(read.UnprocessedKeys.Connections?.Keys).toHaveLength(1);

    db.reset();
    db.partialBatches = true;
    await batchWrite(
      'Connections',
      keys.map((key) => ({ PutRequest: { Item: marshall(key) } })),
    );
    expect(db.dump('Connections')).toHaveLength(3);
    expect(
      await batchGet(
        'Connections',
        keys.map((key) => marshall(key)),
      ),
    ).toHaveLength(3);
  });
});
