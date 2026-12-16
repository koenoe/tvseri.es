import type { AppHomeMe } from '@tvseri.es/schemas';

import { regionFromParam } from '@/lib/geo';
import { appRoute } from '../../_lib/appRoute';
import { answerHomeMe } from '../../_lib/home/homeMeAnswer';

/**
 * `GET /api/app/home/me`: the signed-in viewer's personal Home overlay
 * (Continue watching / Finish setting up, This week for you, Because you watched,
 * More {genre}, If you liked X, personalised Spotlight lines, and library ids).
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppHomeMe> =>
    answerHomeMe(
      viewer,
      regionFromParam(req.nextUrl.searchParams.get('region')),
    ),
);
