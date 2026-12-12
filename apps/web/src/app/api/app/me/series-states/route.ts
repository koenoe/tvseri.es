import {
  type AppSeriesStates,
  SeriesStatesQuerySchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { appError, appRoute } from '../../_lib/appRoute';
import { answerSeriesStates } from '../../_lib/series/seriesStates';

/**
 * `GET /api/app/me/series-states?ids=`: the viewer's state of each series a
 * screen draws a marking control for (a landing's Spotlight, a decade's
 * cards), as the web's page reads them in one go. 1 to 60 ids.
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppSeriesStates | Response> => {
    const query = v.safeParse(SeriesStatesQuerySchema, {
      ids: req.nextUrl.searchParams.get('ids') ?? '',
    });
    if (!query.success) {
      return appError('InvalidRequest', 400);
    }
    return answerSeriesStates(viewer.accessToken, query.output.ids);
  },
);
