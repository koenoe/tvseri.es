/// <reference path="../.sst/platform/config.d.ts" />

import { AUTH_EDGE_KEY_HEADER } from '../packages/constants/src/authEdge';
import { alarmOnLogLine } from './alerts';
import { productionReserved } from './concurrency';
import { connectionsKey } from './connections';
import { domain, zone } from './dns';
import * as dynamo from './dynamo';
import { email } from './email';
import * as secrets from './secrets';

/**
 * The public issuer's share of the Users table: reading users and creating
 * one (a transaction of conditional puts, authorised per put), and moving a
 * passkey's counter and last use on sign-in (a conditional update), not the
 * whole table
 */
const authUsers = new sst.Linkable('AuthUsers', {
  include: [
    sst.aws.permission({
      actions: [
        'dynamodb:GetItem',
        'dynamodb:PutItem',
        'dynamodb:Query',
        'dynamodb:UpdateItem',
      ],
      resources: [dynamo.users.arn, $interpolate`${dynamo.users.arn}/index/*`],
    }),
  ],
  properties: {
    name: dynamo.users.name,
  },
});

/**
 * Sending the sign-in code, not managing SES. Any identity of the account:
 * an account in the SES sandbox also checks the recipient's identity.
 */
const authEmail = new sst.Linkable('AuthEmail', {
  include: [
    sst.aws.permission({
      actions: ['ses:SendEmail'],
      resources: [
        $interpolate`arn:aws:ses:${aws.getRegionOutput().region}:${aws.getCallerIdentityOutput().accountId}:identity/*`,
        email.nodes.configurationSet.arn,
      ],
    }),
  ],
  properties: {
    sender: email.sender,
  },
});

/**
 * The App Review demo sign-in (apps/auth/src/lib/reviewCode.ts), read only
 * by the issuer, so it lives here: `<address>:<6 digits>`, set on production
 * only (deploy.yml, from the repo's APP_REVIEW_CODE). The placeholder isn't
 * that shape, so a stage without a value has it off and still deploys.
 */
const appReviewCode = new sst.Secret('AppReviewCode', 'off');

export const auth = new sst.aws.Auth('Auth', {
  domain: {
    dns: sst.aws.dns({
      zone,
    }),
    name: `auth.${domain}`,
  },
  forceUpgrade: 'v2',
  issuer: {
    // Caps the public issuer (logins + token refreshes) against abuse; 20 is
    // ample for current traffic.
    concurrency: {
      reserved: productionReserved($app.stage, 20),
    },
    // The issuer can't derive the stage's base domain itself; infra/dns.ts is the source of truth.
    environment: {
      BASE_DOMAIN: domain,
    },
    handler: 'apps/auth/src/index.handler',
    link: [
      authEmail,
      authUsers,
      appReviewCode,
      // Seals an Apple refresh token for account deletion's revoke; it can't
      // open one (packages/utils/src/sealedSecret.ts)
      connectionsKey,
      secrets.appleKeyId,
      secrets.applePrivateKeyBase64,
      secrets.authEdgeKey,
      secrets.googleClientId,
    ],
    memory: '1024 MB',
    nodejs: {
      loader: {
        '.css': 'text',
        // The self-hosted Inter for the sign-in pages (apps/auth/src/ui/assets.ts)
        '.woff2': 'binary',
      },
    },
    timeout: '15 seconds',
  },
  transform: {
    // The edge key on every request through CloudFront, replacing any copy
    // the browser sent: the issuer then believes CloudFront-Viewer-Address
    // (forwarded by SST's origin request policy) for its code send cap
    // (apps/auth/src/lib/sendLimits.ts).
    router: (args) => {
      args.edge = {
        viewerRequest: {
          injection: $resolve([secrets.authEdgeKeyRandom.result]).apply(
            ([key]) =>
              `event.request.headers[${JSON.stringify(AUTH_EDGE_KEY_HEADER)}] = { value: ${JSON.stringify(key)} };`,
          ),
        },
      };
    },
  },
});

// Half the day's sign-in code emails are gone (DAILY_SENDS in
// apps/auth/src/lib/sendLimits.ts): normal sign-ins never get near it, so
// someone is likely spending the ceiling from many networks before email
// sign-in pauses for everyone. The patched code provider logs this line once
// a day at most.
alarmOnLogLine(
  'AuthCodeSendsHalf',
  auth.nodes.issuer.apply((fn) => fn.nodes.function.loggingConfig.logGroup),
  '"AUTH CODE SENDS HALF"',
  'Half of the daily sign-in code emails are sent: likely abuse of the email sign-in',
);
