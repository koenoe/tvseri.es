import { vValidator } from '@hono/valibot-validator';
import { SCROBBLE_PROVIDERS } from '@tvseri.es/constants';
import {
  DeleteAccountSchema,
  SeriesStatesQuerySchema,
  UpdateUserSchema,
  UpdateWatchProvidersForUserSchema,
  WelcomeUpdateSchema,
} from '@tvseri.es/schemas';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { queueAccountDeletion } from '@/lib/account/queue';
import { getCalendar } from '@/lib/calendar';
import { providersForWrite, UnknownWatchProviderError } from '@/lib/catalogue';
import { invalidatePaths } from '@/lib/cdn';
import { getCircle } from '@/lib/circle';
import { getCirclePeople } from '@/lib/circlePeople';
import { readCircleSnapshot } from '@/lib/circleSnapshot';
import { getLibraryIds } from '@/lib/db/list';
import { readPrefIds } from '@/lib/db/prefs';
import {
  clearDeletionRequested,
  markDeletionRequested,
  stampWelcome,
  updateUser,
} from '@/lib/db/user';
import { keptOnSave } from '@/lib/db/user/linkedServices';
import { deleteWebhookToken } from '@/lib/db/webhooks';
import { getGetStartedStatus } from '@/lib/getStarted';
import { getOverview } from '@/lib/overview';
import { withProviderColors } from '@/lib/providerColors';
import { readStartedIds } from '@/lib/rollups';
import { getSeriesStates } from '@/lib/seriesStates';
import { getSetupStatus } from '@/lib/setup';
import { requireAuth, type SignedInVariables } from '@/middleware/auth';
import { ViewerRegionQuerySchema } from '@/utils/params';
import connections from './connections';
import exportRoutes from './export';
import home from './home';
import imports from './imports';
import ledger from './ledger';
import member from './member';
import passkeys from './passkeys';
import person from './person';
import series from './series';

// Every route, the sub-routers' too, is behind requireAuth()
const app = new Hono<{ Variables: SignedInVariables }>();

app.use(requireAuth());

app.get('/', async (c) => {
  const { user } = c.get('auth');
  return c.json(user);
});

// One call for labels and `+` states. `started` (a regular episode watched or
// skipped, or the prompt answered) lets the page hide "Seen it before?" before
// the first paint, listed or not; `stopped` is for "You both stopped it".
app.get('/library-ids', async (c) => {
  const { user } = c.get('auth');
  const [library, watched, prefIds] = await Promise.all([
    getLibraryIds(user.id),
    readStartedIds(user.id),
    readPrefIds(user.id),
  ]);
  const started = [...new Set([...watched, ...prefIds.promptDone])].sort(
    (a, b) => a - b,
  );
  return c.json({ ...library, started, stopped: prefIds.stopped });
});

// One call per page for every id with a "+ Watchlist / Seen it" control
app.get(
  '/series-states',
  vValidator('query', SeriesStatesQuerySchema),
  async (c) => {
    const { user } = c.get('auth');
    const { ids } = c.req.valid('query');
    return c.json(await getSeriesStates(user.id, ids, Date.now()));
  },
);

const OverviewQuerySchema = v.object({
  ...ViewerRegionQuerySchema.entries,
  view: v.optional(v.picklist(['up-next'])),
});

// The profile page's trackers and calendar blocks. `?view=up-next`: Up next
// only (Home's Continue watching), without the watchlist, Waiting for and the
// tickets' TMDB lookups.
app.get('/overview', vValidator('query', OverviewQuerySchema), async (c) => {
  const { user } = c.get('auth');
  const { region, view } = c.req.valid('query');
  return c.json(
    await getOverview(user.id, user.country || region, Date.now(), {
      upNextOnly: view === 'up-next',
    }),
  );
});

// The profile calendar: every dated episode of the viewer's shows for
// 12 months, and No date yet. `?region=` as the overview's
app.get(
  '/calendar',
  vValidator('query', ViewerRegionQuerySchema),
  async (c) => {
    const { user } = c.get('auth');
    const { region } = c.req.valid('query');
    return c.json(
      await getCalendar(user.id, user.country || region, Date.now()),
    );
  },
);

// From your circle: unseen shows from the people you follow
app.get('/circle', async (c) => {
  const { user } = c.get('auth');
  const circle = await getCircle(user);
  return c.json(circle);
});

// The Circle page: your follows ranked by match, then the
// followers to follow back; one library read per person, no TMDB
app.get('/circle/people', async (c) => {
  const { user } = c.get('auth');
  const people = await getCirclePeople(user);
  return c.json(people);
});

// Every show the people you follow have (the show page's pre-paint hint
// for Your circle): the one read that builds the viewer's circle snapshot,
// once per session after hydration, never on a page's path
app.get('/circle-ids', async (c) => {
  const { user } = c.get('auth');
  const { ids } = await readCircleSnapshot(user.id);
  return c.json({ ids });
});

// The Get started card's steps; stamps getStartedDoneAt once all done
app.get('/get-started', async (c) => {
  const { user } = c.get('auth');
  return c.json(await getGetStartedStatus(user, Date.now()));
});

// Finish setting up: the five parts and whether the welcome was shown
app.get('/setup', async (c) => {
  const { user } = c.get('auth');
  return c.json(await getSetupStatus(user, Date.now()));
});

// What the member just did in the welcome; the server stamps the time, once
app.put('/welcome', vValidator('json', WelcomeUpdateSchema), async (c) => {
  const { user } = c.get('auth');
  const stamps = await stampWelcome(user.id, c.req.valid('json'), Date.now());
  if (!stamps) {
    throw new HTTPException(404, { message: 'User not found' });
  }
  return c.json(stamps);
});

app.delete('/', vValidator('json', DeleteAccountSchema), async (c) => {
  const { user } = c.get('auth');

  if (c.req.valid('json').confirm !== user.username) {
    throw new HTTPException(400, { message: 'Type your username to confirm' });
  }

  await markDeletionRequested(user.id, Date.now());
  try {
    // Media servers stop marking right away
    await Promise.all(
      SCROBBLE_PROVIDERS.map((type) =>
        deleteWebhookToken({ type, userId: user.id }),
      ),
    );
    await queueAccountDeletion(user.id);
  } catch (error) {
    // Signed out by the stamp but nothing queued: undo it so a retry works
    await clearDeletionRequested(user.id);
    throw error;
  }
  // The public profile and stats leave the CDN now, not when they expire
  await invalidatePaths([
    `/user/${user.id}/*`,
    `/user/by-username/${user.username}`,
  ]);

  return c.json({ status: 'queued' }, 202);
});

app.put('/', vValidator('json', UpdateUserSchema), async (c) => {
  const { user } = c.get('auth');
  const body = c.req.valid('json');

  try {
    const updatedUser = await updateUser(user, body);
    return c.json(updatedUser);
  } catch (err) {
    const error = err as Error;
    if (error.message === 'UsernameAlreadyTaken') {
      throw new HTTPException(409, {
        message: 'UsernameAlreadyTaken',
      });
    }

    throw error;
  }
});

app.put(
  '/watch-providers',
  vValidator('json', UpdateWatchProvidersForUserSchema),
  async (c) => {
    const { user } = c.get('auth');
    const body = c.req.valid('json');

    // Each service by id, as TMDB names it, with its colour worked out here:
    // the list is read on public profiles, so nothing of it is the body's.
    // One TMDB no longer lists stays as saved before (a page sends the whole
    // list back); a new id TMDB doesn't list is a 400
    const ids = body.watchProviders.map(({ id }) => id);
    const known = await providersForWrite(ids, { unknown: 'drop' });
    const saved = new Map(
      (user.watchProviders ?? []).map((provider) => [provider.id, provider]),
    );
    const refused = ids.filter((id) => !known.has(id) && !saved.has(id));
    if (refused.length > 0) {
      throw new UnknownWatchProviderError(
        `Unknown watch provider: ${refused.join(', ')}`,
      );
    }
    const coloured = new Map(
      (await withProviderColors([...known.values()])).map((provider) => [
        provider.id,
        provider,
      ]),
    );
    const named = ids.flatMap((id) => {
      const provider = coloured.get(id) ?? saved.get(id);
      return provider ? [provider] : [];
    });
    // A connected service is never removed by a save: only Disconnect takes
    // it out. The answer is the list saved, which the page then shows
    const updatedUser = await updateUser(user, {
      watchProviders: await keptOnSave(user, named),
    });
    return c.json(updatedUser);
  },
);

app.route('/ledger', ledger);
app.route('/person', person);
app.route('/connections', connections);
app.route('/export', exportRoutes);
app.route('/home', home);
app.route('/imports', imports);
app.route('/member', member);
app.route('/passkeys', passkeys);
app.route('/series', series);

export default app;
