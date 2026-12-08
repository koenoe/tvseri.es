import type { AppProfileCalendar } from '@tvseri.es/schemas';

import { regionFromParam } from '@/lib/geo';

import { appRoute } from '../../../_lib/appRoute';
import { answerProfileCalendar } from '../../../_lib/profile/calendarAnswer';

type Context = Readonly<{ params: Promise<{ username: string }> }>;

/**
 * `GET /api/app/u/[username]/calendar`: 12-month airing calendar + `noDateYet`.
 */
export const GET = appRoute(
  async (viewer, req, { params }: Context): Promise<AppProfileCalendar> =>
    answerProfileCalendar(
      viewer,
      (await params).username,
      regionFromParam(req.nextUrl.searchParams.get('region')),
    ),
);
