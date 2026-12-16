import type { GetMetricDataCommandOutput } from '@aws-sdk/client-cloudwatch';

export type MetricDataPage = Pick<
  GetMetricDataCommandOutput,
  'MetricDataResults' | 'NextToken'
>;

/**
 * One GetMetricData call returns at most 100,800 data points and the rest
 * behind `NextToken` (newest first by default), so reading only the first page
 * would drop the month's oldest days and undercount. A result that comes back
 * `InternalError` or `Forbidden` is missing values the same way: it is named
 * in `unread`, so the caller can still act on the totals it has (a total only
 * grows with the values it misses) and then fail the run.
 * https://docs.aws.amazon.com/AmazonCloudWatch/latest/APIReference/API_MetricDataResult.html
 */
export const sumMetricPages = async (
  getPage: (nextToken: string | undefined) => Promise<MetricDataPage>,
): Promise<
  Readonly<{ totals: Record<string, number>; unread: ReadonlyArray<string> }>
> => {
  const totals: Record<string, number> = {};
  const unread: string[] = [];
  let nextToken: string | undefined;
  do {
    const page = await getPage(nextToken);
    for (const metric of page.MetricDataResults ?? []) {
      if (
        metric.StatusCode === 'InternalError' ||
        metric.StatusCode === 'Forbidden'
      ) {
        unread.push(`${metric.Label ?? metric.Id} (${metric.StatusCode})`);
      }
      if (metric.Label && metric.Values) {
        totals[metric.Label] =
          (totals[metric.Label] ?? 0) +
          metric.Values.reduce((sum, value) => sum + value, 0);
      }
    }
    nextToken = page.NextToken;
  } while (nextToken);
  return { totals, unread };
};
