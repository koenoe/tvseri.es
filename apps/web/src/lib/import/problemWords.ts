import {
  type EpisodeOption,
  type SeriesCandidate,
  shortCode,
} from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';

import { seasonName } from '@/lib/series/episodes/panelRows';
import { seriesLabel } from '@/lib/series/showLabelOf';

import { hasName, type ProblemItem, rowCount } from './problems';

/**
 * The review items' words, the import's and a sync's alike, and the native
 * app's answer. Apart from `problems.ts`, which the import's first load
 * reads: these load with the items.
 */

/**
 * "2019 · Netflix" for a series with the show's name; one with another name
 * (TMDB's closest) leads with its own: "WWII in Colour · 2009 · History".
 * A series with nothing else known is its name alone.
 */
export const candidateLabel = (candidate: SeriesCandidate, name: string) =>
  [
    hasName(candidate, name) ? null : candidate.title,
    candidate.year,
    candidate.network,
  ]
    .filter(Boolean)
    .join(' · ') || candidate.title;

/** What an item stands for: the import's rows, or the sync's entries */
export type ProblemUnit = 'rows' | 'entries';

/** "18 rows", "3 entries" */
export const ITEM_COUNT: Readonly<
  Record<ProblemUnit, (count: number) => string>
> = {
  entries: (count) => plural(count, 'entry', 'entries'),
  rows: rowCount,
};

/** The groups' names and what each holds, the import's and a sync's alike */
export const PROBLEM_GROUP_WORDS = {
  ambiguous: {
    name: 'Which series?',
    what: {
      entries: 'Pick the right one and its episodes come in',
      rows: 'Pick the right one and its rows come in',
    },
  },
  notFound: {
    name: 'Not found',
    what: 'No series or episode by that name on TMDB',
  },
} as const;

/** The item's words around its controls */
export const PROBLEM_ITEM_WORDS = {
  pickSeries: 'Which one?',
  retry: 'Try again',
  search: 'Search manually',
  skip: 'Skip',
  skipAll: 'Skip all',
} as const;

/** "Skip all in Which series?" */
export const skipAllLabel = (groupName: string): string =>
  `Skip all in ${groupName}`;

/** The episode picker's question: "Wednesday (2022) · Season 2: which episode was it?" */
export const whichEpisodeLine = (
  item: Pick<ProblemItem, 'query' | 'season' | 'series'>,
): string => {
  const { series } = item;
  const name = series ? seriesLabel(series.title, series.year) : item.query;
  const season = item.season.trim();
  // Apple TV+, Disney+ and HBO Max send a bare number; Netflix and BBC a name
  const label = /^\d+$/.test(season) ? seasonName(Number(season)) : season;
  const where = label ? ` · ${label}` : '';
  return `${name}${where}: which episode was it?`;
};

/** An episode's chip: "E01 · Pilot" */
export const episodeChipLabel = (episode: EpisodeOption): string =>
  `${shortCode(episode.episodeNumber)} · ${episode.title}`;

/** Search manually's box, the import's and a sync's alike */
export const MANUAL_SEARCH_WORDS = {
  failed: 'Search isn’t answering. Try again in a moment.',
  placeholder: 'Search for the series',
  searching: 'Searching…',
} as const;

/** "“Gladiator” · no series. tvseri.es tracks series, so films can’t come in." */
export const noSeriesLine = (query: string): string =>
  `“${query.trim()}” · no series. tvseri.es tracks series, so films can’t come in.`;

/** "3 series found" */
export const seriesFoundLine = (count: number): string =>
  `${plural(count, 'series')} found`;
