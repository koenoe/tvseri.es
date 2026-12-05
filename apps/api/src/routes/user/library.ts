import { vValidator } from '@hono/valibot-validator';
import {
  isLibrarySortOf,
  LIBRARY_PAGE_SIZE,
  LibraryQuerySchema,
  type LibraryShelf,
  type LibrarySummary,
  librarySortsOf,
} from '@tvseri.es/schemas';
import { type LibraryLetter, LibraryQueryError } from '@tvseri.es/utils';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';

import { getLibrarySummary, getShelfPage } from '@/lib/library';
import { requireAuth } from '@/middleware/auth';
import { PRIVATE_NO_STORE } from '@/utils/cacheHeader';

import { type UserVariables, user } from './middleware';

const app = new Hono<{ Variables: UserVariables }>();

// The Library's shelf counts, the same for any signed-in viewer
app.get('/:id/library', user(), requireAuth(), async (c) => {
  const owner = c.get('user');
  const counts = await getLibrarySummary(owner.id);
  c.header('Cache-Control', PRIVATE_NO_STORE);
  return c.json({ counts } satisfies LibrarySummary);
});

// One page of a shelf, every shelf for any signed-in viewer; the visitor
// filters (`with`) are computed for the token's user, never a given id.
app.get(
  '/:id/library/:shelf{watching|up-to-date|watchlist|finished|stopped|favourites|all}',
  user(),
  requireAuth(),
  vValidator('query', LibraryQuerySchema),
  async (c) => {
    const owner = c.get('user');
    const { user: viewer } = c.get('auth');
    const shelf = c.req.param('shelf') as LibraryShelf;
    const query = c.req.valid('query');
    const isOwner = viewer.id === owner.id;

    if (query.with && isOwner) {
      throw new HTTPException(400, {
        message: 'with is for someone else’s library',
      });
    }
    if (query.filter && shelf !== 'watching') {
      throw new HTTPException(400, { message: 'filter is Watching’s only' });
    }
    const filter = query.filter ?? null;
    const sort = query.sort ?? librarySortsOf(shelf, filter)[0];
    if (!isLibrarySortOf(shelf, sort, filter)) {
      throw new HTTPException(400, { message: `${shelf} has no sort ${sort}` });
    }

    try {
      const page = await getShelfPage({
        before: query.before,
        cursor: query.cursor,
        filter: query.filter,
        from: query.from as LibraryLetter | undefined,
        limit: query.limit ?? LIBRARY_PAGE_SIZE,
        now: Date.now(),
        ownerId: owner.id,
        q: query.q || undefined,
        shelf,
        sort,
        visitorId: isOwner ? null : viewer.id,
        with: query.with,
      });
      c.header('Cache-Control', PRIVATE_NO_STORE);
      return c.json(page);
    } catch (error) {
      if (error instanceof LibraryQueryError) {
        throw new HTTPException(400, { message: error.message });
      }
      throw error;
    }
  },
);

export default app;
