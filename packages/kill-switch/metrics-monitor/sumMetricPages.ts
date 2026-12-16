import type { GetMetricDataCommandOutput } from '@aws-sdk/client-cloudwatch';

export type MetricDataPage = Pick<
  GetMetricDataCommandOutput,
  'MetricDataResults' | 'NextToken'
>;

/**
 * One GetMetricData call returns at most 100,800 data points and the rest
 * behind `NextToken` (newest first by default), so reading only the first page
 * would drop the month's oldest days and undercount. A result that comes back
 * `InternalError` or `Forbidden` is missing values the same way, so it throws
 * rather than pass a short total as "under the limits".
 * https://docs.aws.amazon.com/AmazonCloudWatch/latest/APIReference/API_MetricDataResult.html
 */
export const sumMetricPages = async (
  getPage: (nextToken: string | undefined) => Promise<MetricDataPage>,
): Promise<Record<string, number>> => {
  const totals: Record<string, number> = {};
  let nextToken: string | undefined;
  do {
    const page = await getPage(nextToken);
    for (const metric of page.MetricDataResults ?? []) {
      if (
        metric.StatusCode === 'InternalError' ||
        metric.StatusCode === 'Forbidden'
      ) {
        throw new Error(
          `CloudWatch returned ${metric.StatusCode} for ${metric.Label ?? metric.Id}`,
        );
      }
      if (metric.Label && metric.Values) {
        totals[metric.Label] =
          (totals[metric.Label] ?? 0) +
          metric.Values.reduce((sum, value) => sum + value, 0);
      }
    }
    nextToken = page.NextToken;
  } while (nextToken);
  return totals;
};
