/// <reference path="../.sst/platform/config.d.ts" />

import { domain, zone } from './dns';
import { emailSender } from './email';

/**
 * support@tvseri.es, production only: SES receives it (MX below), keeps the
 * raw message 30 days, and `apps/api/src/lambdas/supportForward.ts` sends it
 * on to the owner's inbox. The address lives in this secret (deploy.yml,
 * from the repo's secrets), never in git; unset (`off`), mail is kept and not
 * forwarded. Cost at a support inbox's volume: cents a year.
 */
export const supportForwardTo = new sst.Secret('SupportForwardTo', 'off');

const account = aws.getCallerIdentityOutput().accountId;
const region = aws.getRegionOutput().region;
const RULE_SET = 'support-mail';
const RULE = 'support-forward';

const bucket = new sst.aws.Bucket('SupportMail', {
  lifecycle: [{ expiresIn: '30 days', id: 'expire-support-mail' }],
  policy: [
    {
      actions: ['s3:PutObject'],
      conditions: [
        {
          test: 'StringEquals',
          values: [account],
          variable: 'aws:SourceAccount',
        },
        {
          test: 'StringEquals',
          values: [
            $interpolate`arn:aws:ses:${region}:${account}:receipt-rule-set/${RULE_SET}:receipt-rule/${RULE}`,
          ],
          variable: 'aws:SourceArn',
        },
      ],
      principals: [{ identifiers: ['ses.amazonaws.com'], type: 'service' }],
    },
  ],
});

const forwarder = new sst.aws.Function('SupportForward', {
  handler: 'apps/api/src/lambdas/supportForward.handler',
  link: [bucket, emailSender, supportForwardTo],
  timeout: '30 seconds',
});

const invoke = new aws.lambda.Permission('SupportForwardInvoke', {
  action: 'lambda:InvokeFunction',
  function: forwarder.name,
  principal: 'ses.amazonaws.com',
  sourceAccount: account,
});

// One active rule set per account and region: this is it
const ruleSet = new aws.ses.ReceiptRuleSet('SupportMailRules', {
  ruleSetName: RULE_SET,
});
new aws.ses.ActiveReceiptRuleSet('SupportMailActive', {
  ruleSetName: ruleSet.ruleSetName,
});

new aws.ses.ReceiptRule(
  'SupportMailRule',
  {
    enabled: true,
    lambdaActions: [
      { functionArn: forwarder.arn, invocationType: 'Event', position: 2 },
    ],
    name: RULE,
    recipients: [`support@${domain}`],
    ruleSetName: ruleSet.ruleSetName,
    s3Actions: [
      { bucketName: bucket.name, objectKeyPrefix: 'inbound/', position: 1 },
    ],
    // SES's spam and virus verdicts, which the forwarder reads
    scanEnabled: true,
    tlsPolicy: 'Optional',
  },
  { dependsOn: [invoke, bucket] },
);

// The apex had no MX: mail for the domain now reaches SES in this region.
// The zone id is set in CI, where production deploys.
new aws.route53.Record('SupportMx', {
  name: domain,
  records: [$interpolate`10 inbound-smtp.${region}.amazonaws.com`],
  ttl: 3600,
  type: 'MX',
  zoneId: zone,
});
