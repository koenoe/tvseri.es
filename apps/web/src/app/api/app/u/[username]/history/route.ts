import type { AppProfileHistory } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { answerProfileHistory } from '../../../_lib/profile/historyAnswer';

type Context = Readonly<{ params: Promise<{ username: string }> }>;

/**
 * `GET /api/app/u/[username]/history`: grouped watch diary with source
 * filter ("Came from") and month index ("Jump to").
 */
export const GET = appRoute(
  async (viewer, req, { params }: Context): Promise<AppProfileHistory> =>
    answerProfileHistory(
      viewer,
      (await params).username,
      req.nextUrl.searchParams,
    ),
);
