import {
  type NextSeasonOutlook,
  type ReturnConfidence,
  type SeriesDetails,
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
import { seriesSeasons, statusLabel } from '@/lib/format/status';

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

/** The Information block's labels, one place for the page and the app */
export const INFO_LABELS = {
  aired: 'Aired',
  country: 'Country of origin',
  episodes: 'Episodes',
  languages: 'Spoken languages',
  network: 'Network',
  nextSeason: 'Next season',
  originalTitle: 'Original title',
  status: 'Status',
  type: 'Type',
} as const;

type InfoItem = Readonly<{ label: string; value: string }>;

/**
 * The Information block as words, in the page's order (column by column):
 * what the native app lists. The page draws the same facts with its links
 * and the network's logo; the outside links stay on the page.
 */
export function informationItems(
  series: Pick<
    SeriesDetails,
    | 'firstAirDate'
    | 'languages'
    | 'lastAirDate'
    | 'network'
    | 'nextEpisodeToAir'
    | 'nextSeason'
    | 'numberOfEpisodes'
    | 'numberOfSeasons'
    | 'originCountry'
    | 'originalTitle'
    | 'seasons'
    | 'status'
    | 'type'
  >,
  runtimes: SeriesRuntimes,
): InfoItem[] {
  const range = runtimeRange(runtimes);
  const items: ReadonlyArray<InfoItem | null> = [
    series.originalTitle
      ? { label: INFO_LABELS.originalTitle, value: series.originalTitle }
      : null,
    {
      label: INFO_LABELS.status,
      value: statusLabel({
        renewedSeason: seriesSeasons(series).renewedSeason,
        status: series.status,
      }),
    },
    series.nextSeason
      ? {
          label: INFO_LABELS.nextSeason,
          value: nextSeasonFact(series.nextSeason).value,
        }
      : null,
    series.type ? { label: INFO_LABELS.type, value: series.type } : null,
    { label: INFO_LABELS.aired, value: airedRange(series) },
    series.originCountry
      ? { label: INFO_LABELS.country, value: series.originCountry.name }
      : null,
    {
      label: INFO_LABELS.languages,
      value: series.languages
        .map((language) => language.englishName)
        .join(', '),
    },
    {
      label: INFO_LABELS.episodes,
      value: [episodesFact(series), range].filter(Boolean).join(' · '),
    },
    series.network
      ? { label: INFO_LABELS.network, value: series.network.name }
      : null,
  ];
  return items.filter(
    (item): item is InfoItem => item !== null && item.value !== '',
  );
}
