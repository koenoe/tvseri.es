import type { AppSeries } from '@tvseri.es/schemas';

import { appRoute } from '../../_lib/appRoute';
import { seriesFor } from '../../_lib/series/seriesFor';
import { toAppSeries } from '../../_lib/series/seriesPage';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * The series page as it is for everyone (the viewer's parts are
 * `/series/:id/me`, so this answer's ETag holds across marks).
 */
export const GET = appRoute(
  async (_viewer, _req, { params }: Context): Promise<AppSeries> =>
    toAppSeries(await seriesFor((await params).id)),
);
