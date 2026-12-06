import type { AppSeriesMe } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { seriesFor } from '../../../_lib/series/seriesFor';
import { seriesFactsOf, toAppSeriesMe } from '../../../_lib/series/viewerParts';
import { viewerViewOf } from '../../../_lib/series/viewerView';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * The viewer's parts of the series page: the progress line, the lists,
 * Next up and the season the wall opens on. The series' own reads are the
 * page's cached ones; the viewer's two run beside them.
 */
export const GET = appRoute(
  async (viewer, _req, { params }: Context): Promise<AppSeriesMe> => {
    const series = await seriesFor((await params).id);
    const [view, facts] = await Promise.all([
      viewerViewOf(viewer, series),
      seriesFactsOf(series),
    ]);
    return toAppSeriesMe(series, view, facts);
  },
);
