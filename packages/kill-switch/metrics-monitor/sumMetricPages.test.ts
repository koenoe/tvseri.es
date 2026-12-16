import { describe, expect, it } from 'vitest';

import { type MetricDataPage, sumMetricPages } from './sumMetricPages';

describe('sumMetricPages', () => {
  const pages: ReadonlyArray<MetricDataPage> = [
    {
      MetricDataResults: [
        { Label: 'Requests', Values: [5, 5] },
        { Label: 'FunctionInvocations', Values: [1] },
      ],
      NextToken: 'page-2',
    },
    {
      // A metric's values can continue on the next page
      MetricDataResults: [
        { Label: 'Requests', Values: [10] },
        { Label: 'BytesDownloaded', Values: [100] },
      ],
      NextToken: 'page-3',
    },
    { MetricDataResults: [{ Label: 'Requests', Values: [1] }] },
  ];

  it('follows NextToken to the last page and sums every value per label', async () => {
    const tokens: Array<string | undefined> = [];
    const totals = await sumMetricPages(async (nextToken) => {
      tokens.push(nextToken);
      const index = nextToken ? Number(nextToken.split('-')[1]) - 1 : 0;
      return pages[index] ?? {};
    });

    expect(tokens).toEqual([undefined, 'page-2', 'page-3']);
    expect(totals).toEqual({
      totals: { BytesDownloaded: 100, FunctionInvocations: 1, Requests: 21 },
      unread: [],
    });
  });

  it('reads a single page when there is no NextToken', async () => {
    let calls = 0;
    const totals = await sumMetricPages(async () => {
      calls++;
      return { MetricDataResults: [{ Label: 'Requests', Values: [3] }] };
    });
    expect(calls).toBe(1);
    expect(totals).toEqual({ totals: { Requests: 3 }, unread: [] });
  });

  it.each(['InternalError', 'Forbidden'] as const)(
    'names a metric that comes back %s, as its values are missing',
    async (StatusCode) => {
      const result = await sumMetricPages(async () => ({
        MetricDataResults: [
          { Label: 'Requests', StatusCode, Values: [] },
          { Label: 'BytesDownloaded', StatusCode: 'Complete', Values: [1] },
        ],
      }));
      expect(result).toEqual({
        totals: { BytesDownloaded: 1, Requests: 0 },
        unread: [`Requests (${StatusCode})`],
      });
    },
  );

  it('sums a PartialData result’s values (the rest follow on later pages)', async () => {
    const result = await sumMetricPages(async () => ({
      MetricDataResults: [
        { Label: 'Requests', StatusCode: 'PartialData', Values: [7] },
      ],
    }));
    expect(result).toEqual({ totals: { Requests: 7 }, unread: [] });
  });
});
