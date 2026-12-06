import type { AppEpisode } from '@tvseri.es/schemas';

import { ApiError } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { toSeasonRatingsView } from '@/lib/series/episodeRatings';
import { isKnownEpisode } from '@/lib/series/episodes/episodeSteps';
import {
  loadEpisodeWithCredits,
  loadSeasonRatings,
  loadSeriesCredits,
} from '@/lib/series/loaders';
import { toNumberParam } from '@/lib/series/numberParam';
import { loadWallEpisodes } from '@/lib/series/pageLoaders';
import { toShowSummary } from '@/lib/series/showSummary';

import { AppNotFound, publicAppRoute } from '../../../../../../_lib/appRoute';
import { toAppEpisode } from '../../../../../../_lib/series/episodeSheet';
import { seriesFor } from '../../../../../../_lib/series/seriesFor';
import { marksOf } from '../../../../../../_lib/series/viewerView';

type Context = Readonly<{
  params: Promise<{ episode: string; id: string; season: string }>;
}>;

/**
 * The episode sheet: the same cached reads as the web's modal (the
 * season's episodes, the episode's credits, the season's IMDb ratings, the
 * regulars) and the viewer's marks. The ratings and the regulars are best
 * effort, as in the modal; an episode the series doesn't have is a 404.
 */
export const GET = publicAppRoute(
  'short',
  async (viewer, _req, { params }: Context): Promise<AppEpisode> => {
    const { episode: episodeParam, id, season: seasonParam } = await params;
    const series = await seriesFor(id);
    const seasonNumber = toNumberParam(seasonParam);
    const episodeNumber = toNumberParam(episodeParam);
    const { seasons } = toShowSummary(series);
    const ref =
      seasonNumber === null || episodeNumber === null
        ? null
        : { episodeNumber, seasonNumber };
    if (!ref || !isKnownEpisode(seasons, ref)) {
      throw new AppNotFound();
    }
    const [view, episodes, details, regulars, ratings] = await Promise.all([
      marksOf(viewer, series),
      loadWallEpisodes(series.id, ref.seasonNumber),
      loadEpisodeWithCredits(series.id, ref.seasonNumber, ref.episodeNumber),
      loadSeriesCredits(series.id).catch(() => null),
      loadSeasonRatings(series.id, ref.seasonNumber).catch(() => null),
    ]);
    if (!episodes) {
      throw new ApiError(503, 'Unavailable');
    }
    if (!details) {
      throw new AppNotFound();
    }
    return toAppEpisode({
      details,
      episode: episodes.episodes.find(
        (item) => item.episodeNumber === ref.episodeNumber,
      ),
      ratings: ratings && toSeasonRatingsView(ratings),
      ref,
      regulars: regulars && !isUnavailable(regulars) ? regulars.cast : [],
      seasons,
      signedIn: viewer !== null,
      view,
    });
  },
);
