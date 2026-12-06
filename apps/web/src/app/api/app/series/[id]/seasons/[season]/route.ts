import type { AppSeason } from '@tvseri.es/schemas';

import { ApiError } from '@/lib/api/client';
import { loadAiringBinge } from '@/lib/series/loaders';
import { toNumberParam } from '@/lib/series/numberParam';
import { loadWallEpisodes } from '@/lib/series/pageLoaders';
import { toShowSummary } from '@/lib/series/showSummary';

import { AppNotFound, publicAppRoute } from '../../../../_lib/appRoute';
import { toAppSeason } from '../../../../_lib/series/seasonWall';
import { seriesFor } from '../../../../_lib/series/seriesFor';
import { marksOf } from '../../../../_lib/series/viewerView';

type Context = Readonly<{
  params: Promise<{ id: string; season: string }>;
}>;

/**
 * One season's header and wall, with the viewer's marks (the one seed
 * read) or signed out with none, as the page's shell draws it: the season
 * from the page's cached read (`loadWallEpisodes`, the same entry the
 * page's wall reads). A season the series
 * doesn't have is a 404; a season that didn't load is a failed read.
 */
export const GET = publicAppRoute(
  'short',
  async (viewer, _req, { params }: Context): Promise<AppSeason> => {
    const { id, season: seasonParam } = await params;
    const series = await seriesFor(id);
    const number = toNumberParam(seasonParam);
    const { seasons } = toShowSummary(series);
    const season = seasons.find((item) => item.seasonNumber === number);
    if (!season) {
      throw new AppNotFound();
    }
    const [view, binge, episodes] = await Promise.all([
      marksOf(viewer, series),
      loadAiringBinge(series.id),
      loadWallEpisodes(series.id, season.seasonNumber),
    ]);
    if (!episodes) {
      throw new ApiError(503, 'Unavailable');
    }
    return toAppSeason({
      binge,
      episodes,
      personal: viewer !== null,
      season,
      view,
    });
  },
);
