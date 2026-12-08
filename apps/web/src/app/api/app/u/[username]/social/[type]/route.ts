import type { AppProfileSocialPage } from '@tvseri.es/schemas';

import { appRoute } from '../../../../_lib/appRoute';
import { answerProfileSocial } from '../../../../_lib/profile/circleAnswer';

type Context = Readonly<{
  params: Promise<{ type: string; username: string }>;
}>;

/**
 * `GET /api/app/u/[username]/social/[type]`: paginated `following` or
 * `followers` list for a member's Circle.
 */
export const GET = appRoute(
  async (viewer, req, { params }: Context): Promise<AppProfileSocialPage> => {
    const { type, username } = await params;
    return answerProfileSocial(
      viewer,
      username,
      type,
      req.nextUrl.searchParams.get('cursor') ?? undefined,
    );
  },
);
