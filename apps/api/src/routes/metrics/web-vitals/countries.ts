import { vValidator } from '@hono/valibot-validator';
import {
  MetricsCountriesQuerySchema,
  type MetricsCountriesResponse,
} from '@tvseri.es/schemas';
import { Hono } from 'hono';

import type { Variables } from '@/middleware/auth';

import { getDateRange } from '../reads';
import { aggregateBreakdown, sortBreakdown } from './queries';

const app = new Hono<{ Variables: Variables }>();

app.get('/', vValidator('query', MetricsCountriesQuerySchema), async (c) => {
  const {
    days,
    device,
    limit,
    sortBy = 'pageviews',
    sortDir = 'desc',
  } = c.req.valid('query');
  const { dates, endDate, startDate } = getDateRange(days);

  const countries = sortBreakdown(
    (await aggregateBreakdown(dates, 'C#', { device })).map(
      ([country, metrics]) => ({ ...metrics, country }),
    ),
    sortBy,
    sortDir,
  );

  const result = limit ? countries.slice(0, limit) : countries;

  const response: MetricsCountriesResponse = {
    countries: result,
    endDate,
    startDate,
    total: countries.length,
  };

  return c.json(response);
});

export default app;
