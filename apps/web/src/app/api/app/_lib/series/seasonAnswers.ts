import 'server-only';

import type { AppEpisode, AppSeason, SeriesDetails } from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { ApiError } from '@/lib/api/client';
import { isUnavailable, UNAVAILABLE } from '@/lib/cache/unavailable';
import type { SeriesBase } from '@/lib/marking/types';
import { toSeasonRatingsView } from '@/lib/series/episodeRatings';
import { isKnownEpisode } from '@/lib/series/episodes/episodeSteps';
import {
  loadAiringBinge,
  loadAiringBingeOrNull,
  loadEpisodeWithCredits,
  loadSeasonRatings,
  loadSeriesCredits,
} from '@/lib/series/loaders';
import { toNumberParam } from '@/lib/series/numberParam';
import { loadWallEpisodes } from '@/lib/series/pageLoaders';
import type { ShowSeasonEpisodes } from '@/lib/series/seasonEpisodes';
import { toShowSummary } from '@/lib/series/showSummary';

import { AppNotFound, degradedIf } from '../appRoute';
import { toAppEpisode } from './episodeSheet';
import { toAppSeason } from './seasonWall';
import { seriesFor } from './seriesFor';
import { marksOf } from './viewerView';

/**
 * A season and an episode are answered twice: for everyone (`viewer` null:
 * no marks, no record, as the page's shell draws them; the CDN keeps it)
 * and for the viewer (`…/me`: their marks, private). One composition for
 * both, so the two answers differ only by the marks.
 */

type SeasonParams = Readonly<{ id: string; season: string }>;

/**
 * One season's header and wall: the season from the page's cached read
 * (`loadWallEpisodes`, the same entry the page's wall reads), the marks
 * from the one seed read when there is a viewer. A season the series
 * doesn't have is a 404; one that didn't load is a failed read.
 */
export async function answerSeason(
  { id, season: seasonParam }: SeasonParams,
  viewer: ViewerContext | null,
): Promise<AppSeason> {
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
  return degradedIf(
    toAppSeason({
      binge: isUnavailable(binge) ? null : binge,
      episodes,
      personal: viewer !== null,
      season,
      view,
    }),
    isUnavailable(binge),
  );
}

/**
 * The viewer's seasons `numbers` from one read of their marks (a write's
 * answer), each with the episodes it was drawn from: the same cached reads
 * as `answerSeason`, one wall a season. A season the series doesn't list,
 * or whose episodes didn't load, is left out.
 */
export async function viewerSeasons(
  series: SeriesDetails,
  numbers: ReadonlyArray<number>,
  view: SeriesBase,
): Promise<
  ReadonlyArray<Readonly<{ episodes: ShowSeasonEpisodes; season: AppSeason }>>
> {
  const { seasons } = toShowSummary(series);
  const [binge, walls] = await Promise.all([
    loadAiringBingeOrNull(series.id),
    Promise.all(numbers.map((n) => loadWallEpisodes(series.id, n))),
  ]);
  return numbers.flatMap((number, index) => {
    const season = seasons.find((item) => item.seasonNumber === number);
    const episodes = walls[index];
    return season && episodes
      ? [
          {
            episodes,
            season: toAppSeason({
              binge,
              episodes,
              personal: true,
              season,
              view,
            }),
          },
        ]
      : [];
  });
}

type EpisodeParams = SeasonParams & Readonly<{ episode: string }>;

/**
 * The episode sheet: the same cached reads as the web's modal (the
 * season's episodes, the episode's credits, the season's IMDb ratings, the
 * regulars). The ratings and the regulars are best effort, as in the
 * modal, and an answer that misses one is kept only briefly; an episode the
 * series doesn't have is a 404.
 */
export async function answerEpisode(
  { episode: episodeParam, id, season: seasonParam }: EpisodeParams,
  viewer: ViewerContext | null,
): Promise<AppEpisode> {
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
    loadSeriesCredits(series.id).catch(() => UNAVAILABLE),
    loadSeasonRatings(series.id, ref.seasonNumber).catch(() => UNAVAILABLE),
  ]);
  if (!episodes) {
    throw new ApiError(503, 'Unavailable');
  }
  if (!details) {
    throw new AppNotFound();
  }
  // Empty ratings are no failure: OMDb down and an unrated season read alike
  return degradedIf(
    toAppEpisode({
      details,
      episode: episodes.episodes.find(
        (item) => item.episodeNumber === ref.episodeNumber,
      ),
      ratings:
        ratings && !isUnavailable(ratings)
          ? toSeasonRatingsView(ratings)
          : null,
      ref,
      regulars: isUnavailable(regulars) ? [] : (regulars?.cast ?? []),
      seasons,
      signedIn: viewer !== null,
      view,
    }),
    [ratings, regulars].some(isUnavailable),
  );
}
