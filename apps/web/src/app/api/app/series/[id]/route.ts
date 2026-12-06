import type { AppSeries } from '@tvseri.es/schemas';

import { publicAppRoute } from '../../_lib/appRoute';
import { seriesFor } from '../../_lib/series/seriesFor';
import { toAppSeries } from '../../_lib/series/seriesPage';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * The series page as it is for everyone (the viewer's parts are
 * `/series/:id/me`, so this answer's ETag holds across marks): the same for
 * everyone, kept by the CDN for the `short` life, as the page's reads.
 */
export const GET = publicAppRoute(
  'short',
  async (_req, { params }: Context): Promise<AppSeries> =>
    toAppSeries(await seriesFor((await params).id)),
);
