import type { AppSeriesMe } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { seriesFor } from '../../../_lib/series/seriesFor';
import { answerSeriesMe } from '../../../_lib/series/viewerParts';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * The viewer's parts of the series page: the progress line, the lists,
 * Next up, Your circle, Remote key states, personalised provider and the season
 * the wall opens on.
 */
export const GET = appRoute(
  async (viewer, req, { params }: Context): Promise<AppSeriesMe> =>
    answerSeriesMe(
      viewer,
      await seriesFor((await params).id),
      req.nextUrl.searchParams.get('region'),
    ),
);
