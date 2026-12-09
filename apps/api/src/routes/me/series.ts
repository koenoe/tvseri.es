import { vValidator } from '@hono/valibot-validator';
import {
  episodeCode,
  type StoppedAt,
  UpdateSeriesPrefsSchema,
} from '@tvseri.es/schemas';
import { lastWatchOf } from '@tvseri.es/utils';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';

import { readBingeDay } from '@/lib/bingeDay';
import { getSeriesStatus } from '@/lib/db/list';
import { getSeriesPrefs, updateSeriesPrefs } from '@/lib/db/prefs';
import { getSeriesWatchSummary } from '@/lib/db/watched';
import { placeIfUnlisted, syncListsForSkips } from '@/lib/listSync';
import { listedEpisodeCodes } from '@/lib/marking/listedEpisodes';
import { getSeriesCircle } from '@/lib/seriesCircle';
import { getSeriesFactsReport } from '@/lib/seriesFacts';
import type { SignedInVariables } from '@/middleware/auth';
import { WriteStateQuerySchema, writeAnswer } from '@/routes/writeAnswer';
import { IdParamSchema } from '@/utils/params';

// Mounted under /me, behind its requireAuth()
const app = new Hono<{ Variables: SignedInVariables }>();

// List status (favourite, watchlist) and prefs in one read (show page).
// `?include=state` adds the series' state as a write answers it: the app's
// mark reads it once after its write instead of reloading its lanes
app.get(
  '/:id/status',
  vValidator('param', IdParamSchema),
  vValidator('query', WriteStateQuerySchema),
  async (c) => {
    const { user } = c.get('auth');
    const { id } = c.req.valid('param');
    return writeAnswer(c, await getSeriesStatus({ id, userId: user.id }), 200, {
      include: c.req.valid('query').include,
      seriesIds: [id],
      userId: user.id,
    });
  },
);

// Your circle on the show page: the people you follow who have it and what
// they do with it (separate from /status: other people's lists, so not on
// the write function)
app.get('/:id/circle', vValidator('param', IdParamSchema), async (c) => {
  const { user } = c.get('auth');
  const { id } = c.req.valid('param');
  return c.json(await getSeriesCircle(user.id, id));
});

app.get('/:id/prefs', vValidator('param', IdParamSchema), async (c) => {
  const { user } = c.get('auth');
  const { id } = c.req.valid('param');
  return c.json(await getSeriesPrefs(user.id, id));
});

/**
 * A wait for the full season with the binge day it was chosen with (no date
 * when the season's read fails); TMDB failing with no facts stored is a 503 to
 * try again
 */
const datedWait = async (seriesId: number, season: number) => {
  const report = await getSeriesFactsReport([seriesId]);
  if (report.failed.has(seriesId)) {
    throw new HTTPException(503, { message: 'Try again shortly' });
  }
  const facts = report.facts.get(seriesId);
  if (!facts?.seasons.some((known) => known.seasonNumber === season)) {
    throw new HTTPException(400, { message: 'No such season to wait for' });
  }
  const binge = await readBingeDay(facts, season);
  return { season, until: binge?.date ?? null };
};

/**
 * Where a stop is: the last regular episode watched (`lastWatchOf`), dated
 * now, or the date of the place stored when it is the same (a stop undone
 * and pressed again, or a stop after Watching again with nothing new);
 * null with nothing regular watched. Read consistently: a mark made just
 * before counts.
 */
const placeStop = async (
  userId: string,
  seriesId: number,
): Promise<StoppedAt | null> => {
  const [prefs, watched] = await Promise.all([
    getSeriesPrefs(userId, seriesId, { consistent: true }),
    getSeriesWatchSummary({ tvSeriesId: seriesId, userId }),
  ]);
  const last = lastWatchOf(watched.items);
  if (!last) {
    return null;
  }
  const code = episodeCode(last);
  return prefs.stoppedAt?.code === code
    ? prefs.stoppedAt
    : { at: Date.now(), code };
};

app.patch(
  '/:id/prefs',
  vValidator('param', IdParamSchema),
  vValidator('query', WriteStateQuerySchema),
  vValidator('json', UpdateSeriesPrefsSchema),
  async (c) => {
    const { user } = c.get('auth');
    const { id } = c.req.valid('param');
    const target = {
      include: c.req.valid('query').include,
      seriesIds: [id],
      userId: user.id,
    };
    const {
      skip: requested,
      waitSeason: season,
      ...rest
    } = c.req.valid('json');
    // Skips are checked against TMDB's episode lists like watched marks: an
    // episode it doesn't list is dropped. Unskips never are, so a stale
    // code can go.
    const stops = rest.paused === 'stop';
    const [skip, waitSeason, stoppedAt] = await Promise.all([
      requested ? listedEpisodeCodes(id, requested) : [],
      typeof season === 'number' ? datedWait(id, season) : season,
      stops ? placeStop(user.id, id) : undefined,
    ]);
    const update = {
      ...rest,
      ...(skip.length > 0 && { skip }),
      ...(waitSeason !== undefined && { waitSeason }),
      ...(stoppedAt !== undefined && { stoppedAt }),
    };
    if (Object.keys(update).length === 0) {
      return writeAnswer(c, await getSeriesPrefs(user.id, id), 200, target);
    }
    const prefs = await updateSeriesPrefs(user.id, id, update);
    // A skipped episode counts as done for Finished
    if (update.skip || update.unskip) {
      await syncListsForSkips(user.id, [id]);
    }
    // A snooze, Back to watching, Watching again (paused null) and Wait for
    // the full season say the series is being watched: one taken out of In
    // progress by hand (an old Hide) is placed again, or it lands on no
    // shelf. Keep answers for a series In progress already; a stop keeps
    // whatever list holds it
    if (
      update.paused === 'snooze' ||
      update.paused === null ||
      update.waitSeason
    ) {
      await placeIfUnlisted(user.id, [id]);
    }
    return writeAnswer(c, prefs, 200, target);
  },
);

export default app;
