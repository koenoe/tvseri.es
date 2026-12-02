import { runSync as runStep } from '@/lib/connections/sync';
import { db } from './db';

/**
 * Runs `message` as the step its run is on, as the message the sync queue
 * holds next would: the tests reuse one message across a run's steps. A
 * second delivery of a step is pinned with the real `runSync`
 * (connectionSync.test.ts).
 */
export const runSync: typeof runStep = (message, ...rest) => {
  const run = db
    .dump('Connections')
    .find(
      (item) =>
        item.pk === `USER#${message.userId}` &&
        item.sk === `SYNC#${message.service}`,
    ) as { sync?: { step?: number } } | undefined;
  const step = run?.sync?.step;
  return runStep(step === undefined ? message : { ...message, step }, ...rest);
};
