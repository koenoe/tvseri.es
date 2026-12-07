import type { AppSeriesHistory } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { answerSeriesHistory } from '../../../_lib/series/historyAnswers';
import { seriesFor } from '../../../_lib/series/seriesFor';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * Every regular season's episodes and the viewer's watch/skip/date records,
 * for the native Watch History and "I'm up to…" sheets.
 */
export const GET = appRoute(
  async (viewer, _req, { params }: Context): Promise<AppSeriesHistory> =>
    answerSeriesHistory(viewer, await seriesFor((await params).id)),
);
