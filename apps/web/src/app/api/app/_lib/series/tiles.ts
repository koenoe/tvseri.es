import 'server-only';

import { episodeCode, type WatchSource } from '@tvseri.es/schemas';
import { formatDuration } from '@tvseri.es/utils';

import { airDay } from '@/lib/format/airDate';
import { restoreOf } from '@/lib/marking/restore';
import type { WatchRecord } from '@/lib/marking/types';
import { formatAirDate } from '@/lib/series/episodes/format';
import {
  type EpisodeMark,
  isWatchedMark,
  type MarkedEpisode,
} from '@/lib/series/episodes/marks';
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

/** How a watch's source reads, with its id (History's Came from and `?from=`) */
export const recordSourceLookOf = (source: WatchSource) => ({
  id: source,
  label: sourceLabel(source),
  logo: sourceLogo(source),
  name: sourceName(source),
});

/** External watch source details for elsewhere marks (null when marked here) */
export const recordSourceOf = (source: WatchRecord['source'] | undefined) =>
  isElsewhere(source) ? recordSourceLookOf(source) : null;

/**
 * A watched episode's full record (source, import, service, minutes, date or
 * undated) for the app to post back as it was, so an undo never rebuilds it
 * from the words; null for the rest
 */
export const restoreFor = (
  mark: EpisodeMark,
  record: WatchRecord | undefined,
) => (record && isWatchedMark(mark) ? restoreOf(record) : null);

/** One episode's viewer record with its external watch source when marked elsewhere */
export function appRecordOf(
  mark: EpisodeMark,
  record: WatchRecord | undefined,
) {
  const words = recordWords(mark, record);
  if (!words) {
    return null;
  }
  const source = isWatchedMark(mark) ? recordSourceOf(record?.source) : null;
  return { ...words, restore: restoreFor(mark, record), source };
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
  runtimeMinutes: Math.max(0, episode.runtime),
  seasonNumber: episode.seasonNumber,
  still: episode.stillImage ?? '',
  title: episode.title,
});
