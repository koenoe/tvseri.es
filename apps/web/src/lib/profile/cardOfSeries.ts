import type { TvSeries } from '@tvseri.es/schemas';

import { seriesSeasons, statusLabel } from '@/lib/format/status';
import { type StartCard, seasonsLabel } from './startCards';

/** A series' network on its card; one without a logo is its name */
export const cardNetwork = (
  series: Pick<TvSeries, 'network'> | null | undefined,
): StartCard['provider'] =>
  series?.network?.name
    ? { logo: series.network.logo || null, name: series.network.name }
    : null;

/** A deck card from a whole show (trending, circle picks) */
export function cardOfSeries(
  series: Pick<
    TvSeries,
    | 'id'
    | 'network'
    | 'numberOfSeasons'
    | 'posterImage'
    | 'seasons'
    | 'slug'
    | 'status'
    | 'title'
  >,
): StartCard {
  const { airedSeasons, renewedSeason } = seriesSeasons(series);
  return {
    id: series.id,
    poster: series.posterImage,
    provider: cardNetwork(series),
    seasons: seasonsLabel(airedSeasons, false),
    slug: series.slug,
    status: statusLabel({ renewedSeason, status: series.status }),
    title: series.title,
  };
}
