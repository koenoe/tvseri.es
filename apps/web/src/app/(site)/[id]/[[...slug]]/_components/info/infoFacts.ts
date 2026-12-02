import {
  type NextSeasonOutlook,
  type ReturnConfidence,
  type SeriesRuntimes,
  seasonCode,
  type TvSeries,
} from '@tvseri.es/schemas';
import { isOver, plural } from '@tvseri.es/utils';

import {
  confidenceLabel,
  estimateReason,
  estimateWords,
  noEstimateReason,
} from '@/lib/format/returnEstimate';
import { seriesSeasons } from '@/lib/format/status';

import { formatAirDate } from '../episodes/format';

/**
 * "Jun 23, 2022 – Jun 25, 2026", or "Jun 23, 2022 – present" while episodes
 * are still to air (a cancelled show's last ones too).
 */
export function airedRange(
  series: Pick<TvSeries, 'firstAirDate' | 'lastAirDate' | 'status'> &
    Partial<Pick<TvSeries, 'nextEpisodeToAir'>>,
): string {
  const first = formatAirDate(series.firstAirDate);
  if (!first) {
    return '';
  }
  if (!isOver(series)) {
    return `${first} – present`;
  }
  const last = formatAirDate(series.lastAirDate);
  return last && last !== first ? `${first} – ${last}` : first;
}

/** "5 seasons · 47 episodes", then " · 20–70 min" once the runtimes are known. */
export function episodesFact(
  series: Pick<
    TvSeries,
    'numberOfEpisodes' | 'numberOfSeasons' | 'seasons' | 'status'
  >,
): string {
  const { airedSeasons } = seriesSeasons(series);
  return [
    airedSeasons > 0 ? plural(airedSeasons, 'season') : '',
    series.numberOfEpisodes > 0
      ? plural(series.numberOfEpisodes, 'episode')
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** "20–70 min" or "28 min" over every episode with a runtime; '' without. */
export function runtimeRange(runtimes: SeriesRuntimes): string {
  const values = Object.values(runtimes)
    .flat()
    .filter((value) => value > 0);
  if (values.length === 0) {
    return '';
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? `${min} min` : `${min}–${max} min`;
}

/**
 * Next season: "S04 · probably 2027", then "Low confidence · seasons 16–28
 * months apart" beside the meter (`confidence`); without an estimate,
 * "S05 · no estimate" and why, with no meter.
 */
export function nextSeasonFact({
  estimate,
  irregular,
  season,
}: NextSeasonOutlook): Readonly<{
  confidence: ReturnConfidence | null;
  reason: string;
  value: string;
}> {
  const code = seasonCode(season);
  if (!estimate) {
    return {
      confidence: null,
      reason: noEstimateReason(irregular),
      value: `${code} · no estimate`,
    };
  }
  const reason = estimateReason(estimate);
  // one sentence after the confidence: its reason runs on in lower case
  const runOn = `${reason.charAt(0).toLowerCase()}${reason.slice(1)}`;
  return {
    confidence: estimate.confidence,
    reason: `${confidenceLabel(estimate.confidence)} · ${runOn}`,
    value: `${code} · ${estimateWords(estimate)}`,
  };
}
