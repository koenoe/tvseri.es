import { vValidator } from '@hono/valibot-validator';
import {
  MetricsRoutesQuerySchema,
  type MetricsRoutesResponse,
} from '@tvseri.es/schemas';
import { Hono } from 'hono';

import type { Variables } from '@/middleware/auth';

import { getDateRange } from '../reads';
import { aggregateBreakdown, sortBreakdown } from './queries';

const app = new Hono<{ Variables: Variables }>();

app.get('/', vValidator('query', MetricsRoutesQuerySchema), async (c) => {
  const {
    country,
    days,
    device,
    limit,
    sortBy = 'pageviews',
    sortDir = 'desc',
  } = c.req.valid('query');
  const { dates, endDate, startDate } = getDateRange(days);

  const routes = sortBreakdown(
    (await aggregateBreakdown(dates, 'R#', { country, device })).map(
      ([route, metrics]) => ({ ...metrics, route }),
    ),
    sortBy,
    sortDir,
  );

  const result = limit ? routes.slice(0, limit) : routes;

  const response: MetricsRoutesResponse = {
    endDate,
    routes: result,
    startDate,
    total: routes.length,
  };

  return c.json(response);
});

export default app;
