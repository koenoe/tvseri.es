import 'server-only';

import {
  type AppSeriesHistory,
  episodeCode,
  type SeriesDetails,
} from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { ApiError } from '@/lib/api/client';
import { nextEpisode, progressOf } from '@/lib/marking/progress';
import { formatAirDate } from '@/lib/series/episodes/format';
import { markEpisodes } from '@/lib/series/episodes/marks';
import { seasonName } from '@/lib/series/episodes/panelRows';
import { loadWallEpisodes } from '@/lib/series/pageLoaders';
import { historySeasons, toShowSummary } from '@/lib/series/showSummary';
import { recordSourceOf } from './tiles';
import { viewerViewOf } from './viewerView';

/**
 * Every regular season's episodes with the viewer's exact watch, skip and date
 * records, powering the native Watch History and "I'm up to…" sheets.
 */
export async function answerSeriesHistory(
  viewer: ViewerContext,
  series: SeriesDetails,
): Promise<AppSeriesHistory> {
  const show = toShowSummary(series);
  const regularSeasons = historySeasons(show.seasons);
  const [view, loadedSeasons] = await Promise.all([
    viewerViewOf(viewer, series),
    Promise.all(
      regularSeasons.map((season) =>
        loadWallEpisodes(series.id, season.seasonNumber),
      ),
    ),
  ]);
  const nextUp = nextEpisode(view);
  const counts = progressOf(view);

  const seasons = regularSeasons.map((season, index) => {
    const loaded = loadedSeasons[index];
    if (!loaded) {
      throw new ApiError(503, 'Unavailable');
    }
    const marked = markEpisodes(
      view,
      season.seasonNumber,
      loaded.episodes,
      nextUp,
    );
    let airedCount = 0;
    let watchedCount = 0;
    let skippedCount = 0;
    const episodes = marked.map(({ episode, mark, record }) => {
      if (mark !== 'unaired') {
        airedCount += 1;
      }
      if (mark === 'watched' || mark === 'unknown') {
        watchedCount += 1;
      } else if (mark === 'skipped') {
        skippedCount += 1;
      }
      const ref = {
        episodeNumber: episode.episodeNumber,
        seasonNumber: season.seasonNumber,
      };
      return {
        airDate: episode.airDate ?? '',
        airDateText: formatAirDate(episode.airDate ?? ''),
        code: episodeCode(ref),
        dateUnknown: record?.dateUnknown === true,
        episodeNumber: episode.episodeNumber,
        mark,
        runtime: episode.runtime,
        source:
          mark === 'watched' || mark === 'unknown'
            ? recordSourceOf(record?.source)
            : null,
        title: episode.title || `Episode ${episode.episodeNumber}`,
        watchedAt: record && !record.dateUnknown ? record.watchedAt : null,
      };
    });
    return {
      airedCount,
      episodes,
      name: seasonName(season.seasonNumber),
      seasonNumber: season.seasonNumber,
      skippedCount,
      watchedCount,
    };
  });

  return {
    airedCount: counts.aired.length,
    neverAskBefore: view.prefs?.neverAskBefore === true,
    seasons,
    watchedCount: counts.watched,
  };
}
