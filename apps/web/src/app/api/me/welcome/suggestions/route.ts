import { WelcomeListSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { privateJson } from '@/app/api/_lib/answers';
import { loadWelcomeSuggestions } from '@/lib/welcome/suggestions';

import { ownPagesRoute } from '../../../handlers';
import { welcomeViewer } from '../_lib/welcomeViewer';

/** As far as Show more can page (12 a page), as the App API's route */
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
 * `GET /api/me/welcome/suggestions?list=&page=` or `?q=`: one page of a
 * welcome step's grid with the member's state on each tile
 * (`loadWelcomeSuggestions`, as `GET /api/app/welcome/suggestions`)
 */
export const GET = ownPagesRoute(async (viewer, req) => {
  const query = v.safeParse(
    QuerySchema,
    Object.fromEntries(req.nextUrl.searchParams),
  );
  if (!query.success) {
    return privateJson({ error: 'InvalidRequest' }, 400);
  }
  const member = await welcomeViewer(viewer, req);
  if (member instanceof Response) {
    return member;
  }
  return Response.json(
    await loadWelcomeSuggestions(
      member,
      'q' in query.output
        ? { q: query.output.q }
        : { list: query.output.list, page: query.output.page },
    ),
  );
});
