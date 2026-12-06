import type { AppEpisode } from '@tvseri.es/schemas';

import { publicAppRoute } from '../../../../../../_lib/appRoute';
import { answerEpisode } from '../../../../../../_lib/series/seasonAnswers';

type Context = Readonly<{
  params: Promise<{ episode: string; id: string; season: string }>;
}>;

/** An episode for everyone (no record); the viewer's is `…/me` */
export const GET = publicAppRoute(
  'short',
  async (_req, { params }: Context): Promise<AppEpisode> =>
    answerEpisode(await params, null),
);
