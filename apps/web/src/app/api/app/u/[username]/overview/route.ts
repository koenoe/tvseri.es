import type { AppProfileOverview } from '@tvseri.es/schemas';

import { regionFromParam } from '@/lib/geo';

import { appRoute } from '../../../_lib/appRoute';
import { answerProfileOverview } from '../../../_lib/profile/overviewAnswer';

type Context = Readonly<{ params: Promise<{ username: string }> }>;

/**
 * `GET /api/app/u/[username]/overview`: the signed-in viewer's view of a
 * member's Overview (owner trackers/lanes or visitor match/shared/split).
 */
export const GET = appRoute(
  async (viewer, req, { params }: Context): Promise<AppProfileOverview> =>
    answerProfileOverview(
      viewer,
      (await params).username,
      regionFromParam(req.nextUrl.searchParams.get('region')),
    ),
);
