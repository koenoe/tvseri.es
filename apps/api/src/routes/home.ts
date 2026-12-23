import { vValidator } from '@hono/valibot-validator';
import { type Context, Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { fetchBingeWalls } from '@/lib/home/bingeWall';
import { fetchNewThisWeekWithStatus } from '@/lib/home/newThisWeek';
import { fetchStillsOfTheDay } from '@/lib/home/stillsOfDay';
import { fetchWhatsOn } from '@/lib/home/whatsOn';
import { cacheHeader, dayBuildCacheControl } from '@/utils/cacheHeader';
import { DayQuerySchema } from '@/utils/dayParam';

const app = new Hono();

/**
 * Nothing to show is a 404 the CDN keeps; nothing because lookups failed is a
 * 503 (retryable, never cached)
 */
const sendDayBuild = (
  c: Context,
  date: string,
  {
    partial,
    result,
  }: Readonly<{
    partial: boolean;
    result: Readonly<{ date: string }> | undefined;
  }>,
) => {
  if (!result) {
    if (partial) {
      throw new HTTPException(503, { message: 'Try again shortly' });
    }
    c.header('Cache-Control', cacheHeader('medium'));
    return c.notFound();
  }

  c.header('Cache-Control', dayBuildCacheControl(date, result, partial));
  return c.json(result);
};

// The same for everyone on a given day; the date is in the URL so it caches
app.get('/stills', vValidator('query', DayQuerySchema), async (c) => {
  const { date } = c.req.valid('query');
  return sendDayBuild(c, date, await fetchStillsOfTheDay(date));
});

app.get('/whats-on', vValidator('query', DayQuerySchema), async (c) => {
  const { date } = c.req.valid('query');
  return sendDayBuild(c, date, await fetchWhatsOn(date));
});

// What to binge: what fits each wall, the same for everyone that day (the
// web gives each series one place, below what Home already draws)
app.get('/binge-wall', vValidator('query', DayQuerySchema), async (c) => {
  const { date } = c.req.valid('query');
  return sendDayBuild(c, date, await fetchBingeWalls(date));
});

// What premiered in the week up to the date, the same for everyone that day;
// yesterday's list stands in (short-cached) while today's can't be built
app.get('/new-this-week', vValidator('query', DayQuerySchema), async (c) => {
  const { date } = c.req.valid('query');
  const { partial, result } = await fetchNewThisWeekWithStatus(date);

  c.header('Cache-Control', dayBuildCacheControl(date, result, partial));
  return c.json(result);
});

export default app;
