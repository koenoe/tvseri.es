import * as v from 'valibot';

import { privateJson } from '@/app/api/_lib/answers';
import { loadWelcomeSuggestions } from '@/lib/welcome/suggestions';
import { WelcomeSuggestionsQuerySchema } from '@/lib/welcome/suggestionsQuery';

import { ownPagesRoute } from '../../../handlers';
import { welcomeViewer } from '../_lib/welcomeViewer';

/**
 * `GET /api/me/welcome/suggestions?list=&page=` or `?q=`: one page of a
 * welcome step's grid with the member's state on each tile
 * (`loadWelcomeSuggestions`, as `GET /api/app/welcome/suggestions`)
 */
export const GET = ownPagesRoute(async (viewer, req) => {
  const query = v.safeParse(
    WelcomeSuggestionsQuerySchema,
    Object.fromEntries(req.nextUrl.searchParams),
  );
  if (!query.success) {
    return privateJson({ error: 'InvalidRequest' }, 400);
  }
  const member = await welcomeViewer(viewer, req);
  if (member instanceof Response) {
    return member;
  }
  return privateJson(
    await loadWelcomeSuggestions(
      member,
      'q' in query.output
        ? { q: query.output.q, step: query.output.step }
        : { list: query.output.list, page: query.output.page },
    ),
  );
});
