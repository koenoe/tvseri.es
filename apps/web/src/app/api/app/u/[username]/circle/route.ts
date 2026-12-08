import type { AppProfileCircle } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { answerProfileCircle } from '../../../_lib/profile/circleAnswer';

type Context = Readonly<{ params: Promise<{ username: string }> }>;

/**
 * `GET /api/app/u/[username]/circle`: owner's taste-ranked circle or
 * visitor's following + followers lists.
 */
export const GET = appRoute(
  async (viewer, _req, { params }: Context): Promise<AppProfileCircle> =>
    answerProfileCircle(viewer, (await params).username),
);
