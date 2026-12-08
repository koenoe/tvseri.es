import type { AppProfileLibrary } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { answerProfileLibrary } from '../../../_lib/profile/libraryAnswer';

type Context = Readonly<{ params: Promise<{ username: string }> }>;

/**
 * `GET /api/app/u/[username]/library`: paginated shelf read with counts,
 * sort/filter/query/A-Z rail and server-computed tile facts.
 */
export const GET = appRoute(
  async (viewer, req, { params }: Context): Promise<AppProfileLibrary> =>
    answerProfileLibrary(
      viewer,
      (await params).username,
      req.nextUrl.searchParams,
    ),
);
