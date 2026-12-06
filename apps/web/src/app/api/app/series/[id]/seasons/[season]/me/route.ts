import type { AppSeason } from '@tvseri.es/schemas';

import { appRoute } from '../../../../../_lib/appRoute';
import { answerSeason } from '../../../../../_lib/series/seasonAnswers';

type Context = Readonly<{
  params: Promise<{ id: string; season: string }>;
}>;

/** A season with the viewer's marks: their facts, Focus and watched group */
export const GET = appRoute(
  async (viewer, _req, { params }: Context): Promise<AppSeason> =>
    answerSeason(await params, viewer),
);
