import { vValidator } from '@hono/valibot-validator';
import { todayUtc } from '@tvseri.es/utils';
import { Hono } from 'hono';
import * as v from 'valibot';
import { getLibraryIds } from '@/lib/db/list';
import { membersBingeWalls } from '@/lib/home/bingeWall';
import { becauseYouWatched, moreGenre } from '@/lib/home/picks';
import { spotlightLines } from '@/lib/home/spotlightLines';
import type { SignedInVariables } from '@/middleware/auth';
import { cacheHeader } from '@/utils/cacheHeader';

const DateQuerySchema = v.object({
  date: v.optional(v.pipe(v.string(), v.isoDate())),
});

// Mounted under /me, behind its requireAuth()
const app = new Hono<{ Variables: SignedInVariables }>();

// Personal rows picked per UTC day: only the viewer's browser keeps them, for
// the daily `short` profile
const HOME_CACHE_CONTROL = cacheHeader('short', { scope: 'private' });

app.use(async (c, next) => {
  await next();
  c.header('Cache-Control', HOME_CACHE_CONTROL);
});

// "Because you watched <a favourite>"
app.get(
  '/because-you-watched',
  vValidator('query', DateQuerySchema),
  async (c) => {
    const { user } = c.get('auth');
    const date = c.req.valid('query').date ?? todayUtc();
    const ids = await getLibraryIds(user.id);

    const favourite = await becauseYouWatched(ids, date, {
      from: 'favorite',
      salt: 'because',
    });
    // No favourites yet: start from a finished show instead
    return c.json(
      favourite.source
        ? favourite
        : await becauseYouWatched(ids, date, {
            from: 'watched',
            salt: 'because',
          }),
    );
  },
);

// "If you liked <a show you finished>": a different pick than the row above
app.get('/if-you-liked', vValidator('query', DateQuerySchema), async (c) => {
  const { user } = c.get('auth');
  const date = c.req.valid('query').date ?? todayUtc();
  const ids = await getLibraryIds(user.id);

  return c.json(
    await becauseYouWatched(ids, date, { from: 'watched', salt: 'liked' }),
  );
});

// What to binge's own part: the rest of the seasons they're in, and what
// they saved, by the wall it fits
app.get('/binge-wall', vValidator('query', DateQuerySchema), async (c) => {
  const { user } = c.get('auth');
  const date = c.req.valid('query').date ?? todayUtc();

  return c.json(await membersBingeWalls(user.id, date, Date.now()));
});

// "More <genre>": the watchlist's most common genre
app.get('/more-genre', async (c) => {
  const { user } = c.get('auth');

  return c.json(await moreGenre(await getLibraryIds(user.id)));
});

// The signed-in line under each spotlight show: "Like Severance, which you favourited"
app.get('/spotlight-lines', async (c) => {
  const { user } = c.get('auth');

  return c.json(await spotlightLines(user.id, await getLibraryIds(user.id)));
});

export default app;
