import { idListSchema, SERIES_STATES_MAX_IDS } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { privateJson } from '@/app/api/_lib/answers';
import { readWelcomeStates } from '@/lib/welcome/states';

import { ownPagesRoute } from '../../../handlers';

const QuerySchema = v.object({ ids: idListSchema(SERIES_STATES_MAX_IDS) });

/**
 * `GET /api/me/welcome/states?ids=`: the viewer's layer over the public
 * welcome grid, each tile's worded state in the asked order (as the app's
 * `/api/app/welcome/states`); a failed read leaves them unpicked
 */
export const GET = ownPagesRoute(async (viewer, req) => {
  const query = v.safeParse(QuerySchema, {
    ids: req.nextUrl.searchParams.get('ids') ?? '',
  });
  if (!query.success) {
    return privateJson({ error: 'InvalidRequest' }, 400);
  }
  return privateJson(
    await readWelcomeStates(viewer.accessToken, query.output.ids),
  );
});
