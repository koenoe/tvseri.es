import type { AppEpisode } from '@tvseri.es/schemas';

import { appRoute } from '../../../../../../../_lib/appRoute';
import { answerEpisode } from '../../../../../../../_lib/series/seasonAnswers';

type Context = Readonly<{
  params: Promise<{ episode: string; id: string; season: string }>;
}>;

/** An episode with the viewer's record and Next up */
export const GET = appRoute(
  async (viewer, _req, { params }: Context): Promise<AppEpisode> =>
    answerEpisode(await params, viewer),
);
