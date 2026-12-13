import {
  type AppWelcomeStates,
  idListSchema,
  SERIES_STATES_MAX_IDS,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { readWelcomeStates } from '@/lib/welcome/suggestions';

import { appError, appRoute } from '../../_lib/appRoute';

const QuerySchema = v.object({ ids: idListSchema(SERIES_STATES_MAX_IDS) });

/**
 * `GET /api/app/welcome/states?ids=`: the tiles' worded states again after
 * a mark, one per id in the asked order (a failed read leaves them unpicked,
 * as the grid's own read does)
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppWelcomeStates | Response> => {
    const query = v.safeParse(QuerySchema, {
      ids: req.nextUrl.searchParams.get('ids') ?? '',
    });
    if (!query.success) {
      return appError('InvalidRequest', 400);
    }
    const { ids } = query.output;
    const states = await readWelcomeStates(viewer.accessToken, ids);
    return {
      states: ids.map((seriesId) => ({
        seriesId,
        state: states.get(seriesId) ?? null,
      })),
    };
  },
);
