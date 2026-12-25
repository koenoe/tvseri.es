/// <reference path="../.sst/platform/config.d.ts" />

import { alarmOnDeadLetters, alarmOnLogLine } from './alerts';
import { auth } from './auth';
import { productionReserved } from './concurrency';
import { connections, connectionsDecrypt, connectionsKey } from './connections';
import * as dynamo from './dynamo';
import * as secrets from './secrets';

/** Account deletion's queued steps: apps/api/src/lib/account/README.md */
const deleteAccountDlq = new sst.aws.Queue('DeleteAccountDLQ', {
  transform: {
    queue: {
      messageRetentionSeconds: 1_209_600, // 14 days (max)
    },
  },
});
alarmOnDeadLetters('DeleteAccountDLQ', deleteAccountDlq);

export const deleteAccountQueue = new sst.aws.Queue('DeleteAccountQueue', {
  dlq: {
    queue: deleteAccountDlq.arn,
    retry: 5, // AWS recommends >= 5 for Lambda consumers (throttles count too)
  },
  // AWS recommends >= 6x the function timeout (6 x 300s)
  visibilityTimeout: '1800 seconds',
});

/**
 * The auth service's storage, for the user's sign-ins (refresh rows): only
 * what deleting one user's partitions needs, not the whole table
 */
const authSignIns = new sst.Linkable('AuthSignIns', {
  include: [
    sst.aws.permission({
      actions: ['dynamodb:BatchWriteItem', 'dynamodb:Query'],
      resources: [auth.nodes.table.arn],
    }),
  ],
  properties: {
    name: auth.nodes.table.name,
  },
});

const deleteAccount = deleteAccountQueue.subscribe(
  {
    concurrency: {
      reserved: productionReserved($app.stage, 2),
    },
    handler: 'apps/api/src/lambdas/deleteAccount.handler',
    // Only the tables it deletes from, its own queue for the next steps, and
    // Apple's key, to revoke the user's Apple tokens (Apple requires it)
    link: [
      authSignIns,
      connections,
      connectionsKey,
      deleteAccountQueue,
      secrets.appleKeyId,
      secrets.applePrivateKeyBase64,
      dynamo.cache,
      dynamo.follow,
      dynamo.lists,
      dynamo.notifications,
      dynamo.users,
      dynamo.watched,
    ],
    memory: '512 MB',
    // Apple's sealed tokens only, never a streaming session
    permissions: connectionsDecrypt('apple'),
    timeout: '300 seconds',
  },
  {
    batch: {
      partialResponses: true, // handler returns batchItemFailures per message
      size: 1,
    },
    transform: {
      eventSourceMapping: (args) => {
        // The poller takes no more batches than the function may run, so
        // none is throttled and burns a receive towards the DLQ. The
        // reservation above stays: it keeps these slots free when the API
        // is busy, which maximum concurrency doesn't.
        args.scalingConfig = { maximumConcurrency: 2 };
      },
    },
  },
);

// An Apple token deletion couldn't revoke (Apple refused our client, or the
// stage has no Apple key): the deletion went on without it, so check the
// stage's Apple secrets (apps/api/src/lib/account/apple.ts)
alarmOnLogLine(
  'AppleRevokeFailed',
  deleteAccount.nodes.function.apply(
    (fn) => fn.nodes.function.loggingConfig.logGroup,
  ),
  '"APPLE REVOKE FAILED"',
  'Account deletion could not revoke a Sign in with Apple token',
);
