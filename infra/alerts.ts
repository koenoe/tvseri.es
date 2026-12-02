/// <reference path="../.sst/platform/config.d.ts" />

/**
 * Failure alerts (production only), to one SNS topic: an alarm per
 * dead-letter queue, firing as soon as a message lands there, alarms on log
 * lines a handled failure writes, and alarms on a function's errors (crons,
 * whose failures reach no queue). About $0.10 per alarm per month.
 *
 * Who gets the email: set `ALERT_EMAIL` in the production deploy's
 * environment (a subscription is created; AWS sends a confirmation mail), or
 * subscribe an address to the `QueueFailureAlerts` topic once in the console.
 */
const isProduction = $app.stage === 'production';

const alertTopic = isProduction
  ? new sst.aws.SnsTopic('QueueFailureAlerts')
  : undefined;

/**
 * Emails `ALERT_EMAIL` whatever is published to the topic, when it is set.
 * Pass the topic's region's provider for a topic outside eu-west-2.
 */
export const emailAlerts = (
  name: string,
  topicArn: $util.Input<string>,
  opts?: $util.CustomResourceOptions,
): void => {
  if (!process.env.ALERT_EMAIL) {
    return;
  }
  new aws.sns.TopicSubscription(
    name,
    { endpoint: process.env.ALERT_EMAIL, protocol: 'email', topic: topicArn },
    opts,
  );
};

if (alertTopic) {
  emailAlerts('QueueFailureAlertsEmail', alertTopic.arn);
}

/** Alarms when a dead-letter queue holds any message (production only) */
export const alarmOnDeadLetters = (
  name: string,
  queue: sst.aws.Queue,
): void => {
  if (!alertTopic) {
    return;
  }
  new aws.cloudwatch.MetricAlarm(`${name}Alarm`, {
    alarmActions: [alertTopic.arn],
    alarmDescription: `Messages in ${name}: a queue or stream consumer failed after all retries`,
    comparisonOperator: 'GreaterThanThreshold',
    dimensions: { QueueName: queue.nodes.queue.name },
    evaluationPeriods: 1,
    metricName: 'ApproximateNumberOfMessagesVisible',
    namespace: 'AWS/SQS',
    okActions: [alertTopic.arn],
    period: 300,
    statistic: 'Maximum',
    threshold: 0,
    treatMissingData: 'notBreaching',
  });
};

/**
 * Alarms when a function logs a line matching `pattern` (a CloudWatch
 * filter pattern on the text log format), for failures handled in code
 * that never reach a dead-letter queue (production only)
 */
export const alarmOnLogLine = (
  name: string,
  logGroupName: $util.Input<string>,
  pattern: string,
  description: string,
): void => {
  if (!alertTopic) {
    return;
  }
  const metric = { name, namespace: 'tvseries/Alerts' };
  new aws.cloudwatch.LogMetricFilter(`${name}Filter`, {
    logGroupName,
    metricTransformation: {
      defaultValue: '0',
      name: metric.name,
      namespace: metric.namespace,
      value: '1',
    },
    name,
    pattern,
  });
  new aws.cloudwatch.MetricAlarm(`${name}Alarm`, {
    alarmActions: [alertTopic.arn],
    alarmDescription: description,
    comparisonOperator: 'GreaterThanThreshold',
    evaluationPeriods: 1,
    metricName: metric.name,
    namespace: metric.namespace,
    okActions: [alertTopic.arn],
    period: 300,
    statistic: 'Sum',
    threshold: 0,
    treatMissingData: 'notBreaching',
  });
};

/**
 * Alarms when a function errors (thrown, timed out or out of memory): for
 * crons and other functions no dead-letter queue watches (production only).
 * An alarm can only notify a topic in its own region: a function outside
 * eu-west-2 passes that region's provider and alert topic.
 */
export const alarmOnFunctionErrors = (
  name: string,
  functionName: $util.Input<string>,
  elsewhere?: Readonly<{
    provider: aws.Provider;
    topicArn: $util.Input<string>;
  }>,
): void => {
  const topicArn = elsewhere?.topicArn ?? alertTopic?.arn;
  if (!isProduction || !topicArn) {
    return;
  }
  new aws.cloudwatch.MetricAlarm(
    `${name}ErrorsAlarm`,
    {
      alarmActions: [topicArn],
      alarmDescription: `${name} failed: its run threw, timed out or ran out of memory`,
      comparisonOperator: 'GreaterThanThreshold',
      dimensions: { FunctionName: functionName },
      evaluationPeriods: 1,
      metricName: 'Errors',
      namespace: 'AWS/Lambda',
      okActions: [topicArn],
      period: 300,
      statistic: 'Sum',
      threshold: 0,
      treatMissingData: 'notBreaching',
    },
    elsewhere && { provider: elsewhere.provider },
  );
};
