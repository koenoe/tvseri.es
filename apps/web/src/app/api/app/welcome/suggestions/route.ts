import {
  type AppWelcomeSuggestions,
  WelcomeListSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { ApiError } from '@/lib/api/client';
import { resolveRegionFromHeaders } from '@/lib/geo';
import { loadWelcomeSuggestions } from '@/lib/welcome/suggestions';

import { appError, appRoute } from '../../_lib/appRoute';

/** As far as Show more can page (12 a page) */
const MAX_PAGE = 20;

const QuerySchema = v.union([
  v.strictObject({
    list: WelcomeListSchema,
    page: v.optional(
      v.pipe(
        v.string(),
        v.toNumber(),
        v.integer(),
        v.minValue(1),
        v.maxValue(MAX_PAGE),
      ),
      '1',
    ),
  }),
  v.strictObject({
    q: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100)),
  }),
]);

/**
 * `GET /api/app/welcome/suggestions?list=&page=` or `?q=`: one page of a
 * welcome step's grid with the member's state on each tile, as the web's
 * steps draw theirs (`loadWelcomeSuggestions`): their services' catalogues
 * where they are, then what's popular; or a search.
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppWelcomeSuggestions | Response> => {
    const query = v.safeParse(
      QuerySchema,
      Object.fromEntries(req.nextUrl.searchParams),
    );
    if (!query.success) {
      return appError('InvalidRequest', 400);
    }
    const user = await viewer.user();
    if (!user) {
      throw new ApiError(404, 'UserNotFound');
    }
    return loadWelcomeSuggestions(
      {
        accessToken: viewer.accessToken,
        providers: user.watchProviders ?? [],
        region: resolveRegionFromHeaders(user, req.headers),
      },
      'q' in query.output
        ? { q: query.output.q }
        : { list: query.output.list, page: query.output.page },
    );
  },
);
