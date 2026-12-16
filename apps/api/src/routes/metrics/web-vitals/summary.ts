import { vValidator } from '@hono/valibot-validator';
import {
  MetricsSummaryQuerySchema,
  type MetricsSummaryResponse,
} from '@tvseri.es/schemas';
import { Hono } from 'hono';
import { metricsPk } from '@/lib/metrics/keys';
import type { Variables } from '@/middleware/auth';
import { getDateRange } from '../reads';
import { aggregateSummaries, getExact } from './queries';

const app = new Hono<{ Variables: Variables }>();

app.get('/', vValidator('query', MetricsSummaryQuerySchema), async (c) => {
  const { country, days, device } = c.req.valid('query');
  const { dates, endDate, startDate } = getDateRange(days);

  // Filters are part of the key: <date>#D#<device>#C#<country>
  const summaries = await getExact(
    dates.map((date) => ({
      pk: metricsPk(date, { country, device }),
      sk: 'SUMMARY',
    })),
  );

  summaries.sort((a, b) => a.date.localeCompare(b.date));

  const aggregated = aggregateSummaries(summaries);

  const response: MetricsSummaryResponse = {
    aggregated,
    endDate,
    series: summaries.map((s) => ({
      CLS: s.CLS,
      date: s.date,
      FCP: s.FCP,
      INP: s.INP,
      LCP: s.LCP,
      pageviews: s.pageviews,
      score: s.score,
      TTFB: s.TTFB,
    })),
    startDate,
  };

  return c.json(response);
});

export default app;
