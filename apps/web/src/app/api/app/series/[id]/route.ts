import type { AppSeries } from '@tvseri.es/schemas';

import { regionFromParam } from '@/lib/geo';

import { publicAppRoute } from '../../_lib/appRoute';
import { seriesFor } from '../../_lib/series/seriesFor';
import { toAppSeries } from '../../_lib/series/seriesPage';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * The series page as it is for everyone (the viewer's parts are
 * `/series/:id/me`, so this answer's ETag holds across marks): the same for
 * everyone, kept by the CDN for the `short` life, as the page's reads (the
 * outage life when a part of it didn't load: `toAppSeries`).
 * The age rating and the service are the region's the app names
 * (`?region=GB`, the device's; else the web's default): the query is part
 * of the CDN's key, as search's `?q=` is.
 */
export const GET = publicAppRoute(
  'short',
  async (req, { params }: Context): Promise<AppSeries> =>
    toAppSeries(
      await seriesFor((await params).id),
      regionFromParam(req.nextUrl.searchParams.get('region')),
    ),
);
