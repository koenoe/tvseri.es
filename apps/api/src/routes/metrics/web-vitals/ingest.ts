import { SendMessageBatchCommand } from '@aws-sdk/client-sqs';
import { vValidator } from '@hono/valibot-validator';
import { WebVitalsBatchSchema } from '@tvseri.es/schemas';
import { chunk } from '@tvseri.es/utils';
import { Hono } from 'hono';
import { Resource } from 'sst';

import { sqs } from '@/lib/sqs';
import type { Variables } from '@/middleware/auth';

const app = new Hono<{ Variables: Variables }>();

/**
 * POST /metrics/web-vitals
 *
 * Receive batched web vitals metrics from the browser and queue for processing.
 * Accepts an array of metrics (batched on visibilitychange/pagehide).
 */
app.post('/', vValidator('json', WebVitalsBatchSchema), async (c) => {
  // The raw row's day and sort key come from the timestamp: the arrival
  // time, as a browser's clock may be off or made up
  const arrived = new Date().toISOString();
  const metrics = c.req
    .valid('json')
    .map((metric) => ({ ...metric, timestamp: arrived }));

  if (metrics.length === 0) {
    return c.body(null, 204);
  }

  // SQS SendMessageBatch takes at most 10 messages per request
  const batches = chunk(metrics, 10);

  try {
    await Promise.all(
      batches.map((batch, batchIndex) =>
        sqs.send(
          new SendMessageBatchCommand({
            Entries: batch.map((metric, index) => ({
              Id: `${batchIndex}-${index}`,
              MessageBody: JSON.stringify(metric),
            })),
            QueueUrl: Resource.MetricsQueue.url,
          }),
        ),
      ),
    );
  } catch (error) {
    console.error('[metrics] Failed to queue web vitals batch:', error);
    return c.json({ error: 'Failed to process metrics' }, 500);
  }

  return c.body(null, 204);
});

export default app;
