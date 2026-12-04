import {
  type NextSeasonOutlook,
  type ReturnConfidence,
  type SeriesRuntimes,
  seasonCode,
  type TvSeries,
} from '@tvseri.es/schemas';
import { isOver, plural } from '@tvseri.es/utils';

import { formatAirWeekdayDayYear } from '@/lib/format/airDate';
import {
  confidenceLabel,
  estimateLine,
  estimateReason,
  noEstimateReason,
} from '@/lib/format/returnEstimate';
import { seriesSeasons } from '@/lib/format/status';

import { formatAirDate } from '@/lib/series/episodes/format';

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
 * Next season: "S21 · Thu Jan 28, 2027" once TMDB dates it; else "S04 ·
 * probably 2027" with the meter and "Low confidence · seasons 16–28 months
 * apart"; without an estimate "S05 · no estimate", an empty meter and why.
 */
export function nextSeasonFact(outlook: NextSeasonOutlook): Readonly<{
  value: string;
  detail?: Readonly<{ confidence: ReturnConfidence | null; reason: string }>;
}> {
  const code = seasonCode(outlook.season);
  if ('date' in outlook) {
    return { value: `${code} · ${formatAirWeekdayDayYear(outlook.date)}` };
  }
  const { estimate, irregular, season } = outlook;
  if (!estimate) {
    return {
      detail: { confidence: null, reason: noEstimateReason(irregular) },
      value: `${code} · no estimate`,
    };
  }
  return {
    detail: {
      confidence: estimate.confidence,
      reason: `${confidenceLabel(estimate.confidence)} · ${estimateReason(estimate)}`,
    },
    value: estimateLine(season, estimate).text,
  };
}
