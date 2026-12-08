import 'server-only';

import { episodeCode } from '@tvseri.es/schemas';
import { formatDuration } from '@tvseri.es/utils';

import { airDay } from '@/lib/format/airDate';
import type { WatchRecord } from '@/lib/marking/types';
import { formatAirDate } from '@/lib/series/episodes/format';
import type { EpisodeMark, MarkedEpisode } from '@/lib/series/episodes/marks';
import { recordWords } from '@/lib/series/episodes/wall';
import {
  isElsewhere,
  sourceLabel,
  sourceLogo,
  sourceName,
} from '@/lib/watchSource/look';

/** "28m", '' when the runtime is unknown (never an invented one) */
export const runtimeWords = (minutes: number): string =>
  minutes > 0 ? formatDuration(minutes) : '';

/**
 * An air date as the app reads it, its calendar day: `YYYY-MM-DD` (the API
 * sends a midnight UTC instant), '' when it has none
 */
export const airDateOf = (airDate: string | undefined): string =>
  airDate && airDay(airDate) ? airDate.slice(0, 10) : '';

/** External watch source details for elsewhere marks (null when marked here) */
export const recordSourceOf = (source: WatchRecord['source'] | undefined) =>
  isElsewhere(source)
    ? {
        label: sourceLabel(source),
        logo: sourceLogo(source),
        name: sourceName(source),
      }
    : null;

/** One episode's viewer record with its external watch source when marked elsewhere */
export function appRecordOf(
  mark: EpisodeMark,
  record: WatchRecord | undefined,
) {
  const words = recordWords(mark, record);
  if (!words) {
    return null;
  }
  const source =
    mark === 'watched' || mark === 'unknown'
      ? recordSourceOf(record?.source)
      : null;
  return { ...words, source };
}

/** An episode as a tile or row of the wall draws it, with the viewer's mark */
export const toTile = ({ episode, mark, record }: MarkedEpisode) => ({
  airDate: airDateOf(episode.airDate),
  airDateText: formatAirDate(episode.airDate ?? ''),
  code: episodeCode(episode),
  description: episode.description ?? '',
  episodeNumber: episode.episodeNumber,
  mark,
  record: appRecordOf(mark, record),
  runtime: runtimeWords(episode.runtime),
  seasonNumber: episode.seasonNumber,
  still: episode.stillImage ?? '',
  title: episode.title,
});
