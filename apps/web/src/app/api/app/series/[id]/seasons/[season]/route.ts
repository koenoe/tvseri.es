import type { AppSeason } from '@tvseri.es/schemas';

import { publicAppRoute } from '../../../../_lib/appRoute';
import { answerSeason } from '../../../../_lib/series/seasonAnswers';

type Context = Readonly<{
  params: Promise<{ id: string; season: string }>;
}>;

/**
 * A season for everyone, as the page's shell draws it (no marks); the
 * viewer's is `…/me`
 */
export const GET = publicAppRoute(
  'short',
  async (_req, { params }: Context): Promise<AppSeason> =>
    answerSeason(await params, null),
);
