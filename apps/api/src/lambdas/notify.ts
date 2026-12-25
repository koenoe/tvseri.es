import type { Context } from 'aws-lambda';

import { runClock } from '@/lib/notify/clock';
import { createSender } from '@/lib/notify/sender';

/** What is left when no new member is started */
const RESERVE_MS = 30_000;

/** Every minute. A member who failed ends the run as failed, so it is seen */
export const handler = async (_event: unknown, context: Context) => {
  const sender = createSender();
  if (!sender) {
    return;
  }
  try {
    const { due, failed, sent } = await runClock(
      Date.now(),
      sender,
      () => context.getRemainingTimeInMillis() > RESERVE_MS,
    );
    if (due > 0) {
      console.log('[NOTIFY]', { due, failed: failed.length, sent });
    }
    if (failed.length > 0) {
      throw new AggregateError(failed, `${failed.length} members not served`);
    }
  } finally {
    await sender.close();
  }
};
