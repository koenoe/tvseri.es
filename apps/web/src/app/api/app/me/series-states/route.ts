import {
  type AppSeriesStates,
  SeriesStatesQuerySchema,
} from '@tvseri.es/schemas';

import { appRoute } from '../../_lib/appRoute';
import { valid } from '../../_lib/input';
import { answerSeriesStates } from '../../_lib/series/seriesStates';

/**
 * `GET /api/app/me/series-states?ids=`: the viewer's state of each series a
 * screen draws a marking control for (a landing's Spotlight, a decade's
 * cards), as the web's page reads them in one go. 1 to 60 ids.
 */
export const GET = appRoute(async (viewer, req): Promise<AppSeriesStates> => {
  const { ids } = valid(SeriesStatesQuerySchema, {
    ids: req.nextUrl.searchParams.get('ids') ?? '',
  });
  return answerSeriesStates(viewer.accessToken, ids);
});
