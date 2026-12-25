/// <reference path="../.sst/platform/config.d.ts" />

import { alarmOnFunctionErrors } from './alerts';
import { productionReserved } from './concurrency';
import { connections } from './connections';
import * as dynamo from './dynamo';
import * as secrets from './secrets';

/**
 * The app's notifications: once a minute, the members whose 9:00, 18:00 or
 * event has come (apps/api/src/lambdas/notify.ts). Straight to Apple: SNS
 * would check the key when it is deployed, so a stage without one couldn't
 * deploy, and keeps one address per service instead of per phone.
 */
const notify = new sst.aws.Cron('Notify', {
  function: {
    // A run that is still busy leaves its members leased, so the next one
    // takes the others
    concurrency: { reserved: productionReserved($app.stage, 2) },
    handler: 'apps/api/src/lambdas/notify.handler',
    link: [
      connections,
      dynamo.cache,
      dynamo.follow,
      dynamo.lists,
      dynamo.notifications,
      dynamo.users,
      dynamo.watched,
      secrets.applePushKeyId,
      secrets.applePushPrivateKeyBase64,
      secrets.tmdbApiAccessToken,
      secrets.tmdbApiKey,
    ],
    memory: '512 MB',
    timeout: '120 seconds',
  },
  schedule: 'rate(1 minute)',
});

// No queue sees a failed run
alarmOnFunctionErrors(
  'Notify',
  notify.nodes.function.apply((fn) => fn.name),
);
