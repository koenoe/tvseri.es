import type { SQSEvent } from 'aws-lambda';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { handler } from '@/lambdas/metrics';

import { db } from './db';

/**
 * The metrics queue subscriber: each SQS message is one raw metric row. One
 * BatchWriteItem may not name a key twice (DynamoDB refuses the whole batch),
 * and a refused batch must fail only its own messages.
 */

const TIMESTAMP = '2026-11-26T10:00:00.000Z';

const webVital = (value: number) => ({
  client: { platform: 'web', userAgent: null, version: null },
  country: 'GB',
  delta: value,
  device: { type: 'desktop' },
  id: 'v5-1764151200000-1234567890123',
  name: 'CLS',
  navigationType: 'navigate',
  path: '/',
  rating: 'good',
  route: '/',
  timestamp: TIMESTAMP,
  type: 'web-vital',
  value,
});

const event = (...bodies: ReadonlyArray<unknown>) =>
  ({
    Records: bodies.map((body, index) => ({
      body: JSON.stringify(body),
      messageId: `m${index}`,
    })),
  }) as unknown as SQSEvent;

beforeEach(() => {
  // Every row lands on the same shard, as two can by chance in production
  vi.spyOn(Math, 'random').mockReturnValue(0.3);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('metrics queue subscriber', () => {
  it('writes one row, the last report, for two messages with the same key', async () => {
    const result = await handler(event(webVital(0.05), webVital(0.12)));

    expect(result.batchItemFailures).toEqual([]);
    const rows = db.dump('MetricsRaw');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      pk: 'WEB#2026-11-26#3',
      sk: `${TIMESTAMP}#v5-1764151200000-1234567890123`,
      value: 0.12,
    });
  });

  it('writes one row for a metric read twice, whatever shards it drew', async () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.1).mockReturnValueOnce(0.7);

    const result = await handler(event(webVital(0.05), webVital(0.05)));

    expect(result.batchItemFailures).toEqual([]);
    expect(db.dump('MetricsRaw')).toHaveLength(1);
  });

  it('fails every message behind a row whose write was refused', async () => {
    vi.spyOn(db, 'send').mockRejectedValue(new Error('ServiceUnavailable'));

    const result = await handler(event(webVital(0.05), webVital(0.12)));

    expect(result.batchItemFailures).toEqual([
      { itemIdentifier: 'm0' },
      { itemIdentifier: 'm1' },
    ]);
  });

  it('fails only the message it cannot read', async () => {
    const result = await handler({
      Records: [
        { body: 'not json', messageId: 'bad' },
        { body: JSON.stringify(webVital(0.05)), messageId: 'good' },
      ],
    } as unknown as SQSEvent);

    expect(result.batchItemFailures).toEqual([{ itemIdentifier: 'bad' }]);
    expect(db.dump('MetricsRaw')).toHaveLength(1);
  });
});
