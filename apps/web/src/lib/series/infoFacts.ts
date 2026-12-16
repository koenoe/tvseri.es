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
import { landingPathFor } from '@/lib/routing/landingPath';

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

/** "5 seasons · 47 episodes" (`informationItems` adds " · 20–70 min" once the runtimes are known) */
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

/** Words of a fact, and the landing they link to (null: plain words) */
type InfoPart = Readonly<{ href: string | null; text: string }>;

/** A fact: its words, and the same words in the parts the page links */
type InfoItem = Readonly<{
  label: string;
  /** The parts' words joined by ", " */
  parts: ReadonlyArray<InfoPart>;
  value: string;
}>;

const PART_SEPARATOR = ', ';

const part = (text: string, href?: string): InfoPart => ({
  href: href ?? null,
  text,
});

/** A fact of plain words, one part; null when it has none */
const plain = (label: string, value: string): InfoItem | null =>
  value ? { label, parts: [part(value)], value } : null;

/** A fact of linked words, each its own part; null when it has none */
const linked = (
  label: string,
  parts: ReadonlyArray<InfoPart>,
): InfoItem | null =>
  parts.length > 0
    ? {
        label,
        parts,
        value: parts.map(({ text }) => text).join(PART_SEPARATOR),
      }
    : null;

/**
 * The Information block as words, in the page's order (column by column):
 * what the native app lists. The country, each spoken language and the
 * network link to their landings as the page's `Information` does (the
 * same `landingPathFor`), a value without one plain words. The page draws
 * the network's logo; the outside links stay on the page.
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
  const { network, originCountry } = series;
  const items: ReadonlyArray<InfoItem | null> = [
    plain(INFO_LABELS.originalTitle, series.originalTitle ?? ''),
    plain(
      INFO_LABELS.status,
      statusLabel({
        renewedSeason: seriesSeasons(series).renewedSeason,
        status: series.status,
      }),
    ),
    series.nextSeason
      ? plain(INFO_LABELS.nextSeason, nextSeasonFact(series.nextSeason).value)
      : null,
    plain(INFO_LABELS.type, series.type ?? ''),
    plain(INFO_LABELS.aired, airedRange(series)),
    originCountry
      ? linked(INFO_LABELS.country, [
          part(
            originCountry.name,
            landingPathFor('country', originCountry.code),
          ),
        ])
      : null,
    linked(
      INFO_LABELS.languages,
      series.languages.map((language) =>
        part(language.englishName, landingPathFor('language', language.code)),
      ),
    ),
    plain(
      INFO_LABELS.episodes,
      [episodesFact(series), range].filter(Boolean).join(' · '),
    ),
    network
      ? linked(INFO_LABELS.network, [
          part(network.name, landingPathFor('network', network.id)),
        ])
      : null,
  ];
  return items.filter((item): item is InfoItem => item !== null);
}
