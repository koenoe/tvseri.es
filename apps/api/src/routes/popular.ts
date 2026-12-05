import { vValidator } from '@hono/valibot-validator';
import { Hono } from 'hono';
import * as v from 'valibot';
import { fetchPopularTvSeriesByYear } from '@/lib/tmdb/discover';
import { cachedNotFound } from '@/middleware/cacheControl';
import { cacheHeader } from '@/utils/cacheHeader';
import { YearParamSchema } from '@/utils/params';

const app = new Hono();

// A stats page's year: any other would be a TMDB call for nobody
const PopularParamSchema = v.object({ year: v.optional(YearParamSchema) });

app.get(
  '/:year{[0-9]{4}}?',
  vValidator('param', PopularParamSchema),
  async (c) => {
    const items = await fetchPopularTvSeriesByYear(
      c.req.valid('param').year ?? new Date().getFullYear(),
    );

    c.header('Cache-Control', cacheHeader('medium'));

    return c.json(items);
  },
);

// Non-matching paths (e.g. a year that isn't four digits): cacheable 404, like the real route
app.get('*', cachedNotFound('medium'));

export default app;
