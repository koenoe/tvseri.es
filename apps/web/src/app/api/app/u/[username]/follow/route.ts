import type { AppProfileFollowResult } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { answerProfileFollow } from '../../../_lib/profile/circleAnswer';

type Context = Readonly<{ params: Promise<{ username: string }> }>;

/** `POST /api/app/u/[username]/follow` */
export const POST = appRoute(
  async (viewer, _req, { params }: Context): Promise<AppProfileFollowResult> =>
    answerProfileFollow(viewer, (await params).username, true),
);

/** `DELETE /api/app/u/[username]/follow` */
export const DELETE = appRoute(
  async (viewer, _req, { params }: Context): Promise<AppProfileFollowResult> =>
    answerProfileFollow(viewer, (await params).username, false),
);
