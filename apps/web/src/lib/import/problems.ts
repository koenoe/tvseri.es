import type { EpisodeOption, SeriesCandidate } from '@tvseri.es/schemas';
import { episodeCode, shortCode } from '@tvseri.es/schemas';
import { plural, toSlug } from '@tvseri.es/utils';
import { andList } from '@/lib/format/list';
import type { ImportProblem, ImportProblemKind } from '@/lib/import/contract';
import { seriesLabel } from '@/lib/series/showLabelOf';

const normalise = (title: string) => title.trim().toLowerCase();

const DIGITS = /^\d+$/;

/**
 * The row as the user knows it: "Wednesday: Season 2: Part 1 Recap" for a
 * Netflix title, "Severance · S02E10" for numeric columns.
 */
export const rowLabel = (
  row: Readonly<{ title: string; season: string; episode: string }>,
): string => {
  if (DIGITS.test(row.season) && DIGITS.test(row.episode)) {
    return `${row.title} · ${episodeCode({
      episodeNumber: Number(row.episode),
      seasonNumber: Number(row.season),
    })}`;
  }
  return [row.title, row.season, row.episode].filter(Boolean).join(': ');
};

/** "18 rows", "1 row" */
export const rowCount = (count: number) => plural(count, 'row');

const yearsOf = (candidates: ReadonlyArray<SeriesCandidate> = []) =>
  candidates
    .map((candidate) => candidate.year)
    .filter((year): year is string => Boolean(year))
    .sort();

/**
 * When none has it exactly, the matcher offers TMDB's closest series, sometimes
 * only one.
 */
export const hasName = (candidate: SeriesCandidate, name: string): boolean => {
  const slug = toSlug(name);
  return slug
    ? toSlug(candidate.title) === slug
    : candidate.title.trim().toLowerCase() === name.trim().toLowerCase();
};

const NUMBER_WORDS = ['', 'One', 'Two', 'Three', 'Four'];

/** "Two series have this name", or TMDB's closest suggestions counted as they are */
const shareLine = (
  name: string,
  candidates: ReadonlyArray<SeriesCandidate> = [],
) => {
  const count = candidates.length;
  if (count > 1 && candidates.every((candidate) => hasName(candidate, name))) {
    return `${NUMBER_WORDS[count] ?? String(count)} series have this name`;
  }
  return count === 1
    ? 'A series with a similar name'
    : 'Series with similar names';
};

export type UnmatchedLine = Readonly<{
  key: string;
  title: string;
  /** "18 rows" */
  count: string;
  why: string;
}>;

const andMore = (titles: ReadonlyArray<string>) =>
  titles.length > 1
    ? `${titles[0]}, and ${titles.length - 1} more`
    : (titles[0] ?? '');

/**
 * The Check step's list behind "Show": one line per
 * show with several series of its name (most rows first), then one line for
 * series TMDB doesn't know and one for episodes it doesn't know.
 */
export function unmatchedLines(
  problems: ReadonlyArray<ImportProblem>,
): ReadonlyArray<UnmatchedLine> {
  const ambiguous = new Map<
    string,
    {
      title: string;
      count: number;
      candidates?: ReadonlyArray<SeriesCandidate>;
    }
  >();
  const series: string[] = [];
  const seriesSeen = new Set<string>();
  let seriesRows = 0;
  const episodes: string[] = [];
  let episodeRows = 0;

  for (const problem of problems) {
    if (problem.kind === 'ambiguous') {
      const key = normalise(problem.row.title);
      const group = ambiguous.get(key);
      if (group) {
        group.count++;
      } else {
        ambiguous.set(key, {
          candidates: problem.candidates,
          count: 1,
          title: problem.row.title,
        });
      }
    } else if (problem.kind === 'series-not-found') {
      seriesRows++;
      const key = normalise(problem.row.title);
      if (!seriesSeen.has(key)) {
        seriesSeen.add(key);
        series.push(rowLabel(problem.row));
      }
    } else if (problem.kind === 'episode-not-found') {
      episodeRows++;
      episodes.push(rowLabel(problem.row));
    }
  }

  const lines: UnmatchedLine[] = [...ambiguous.entries()]
    .sort(([, a], [, b]) => b.count - a.count)
    .map(([key, group]) => {
      const years = yearsOf(group.candidates);
      return {
        count: rowCount(group.count),
        key: `amb:${key}`,
        title: group.title,
        why:
          years.length > 1
            ? `${shareLine(group.title, group.candidates)} (${andList(years)}).`
            : `${shareLine(group.title, group.candidates)}.`,
      };
    });
  if (seriesRows > 0) {
    lines.push({
      count: rowCount(seriesRows),
      key: 'series',
      title: andMore(series),
      why: 'Look like films, not series.',
    });
  }
  if (episodeRows > 0) {
    lines.push({
      count: rowCount(episodeRows),
      key: 'episodes',
      title: andMore(episodes),
      why: 'Recaps and extras that aren’t episodes.',
    });
  }
  return lines;
}

/** One fixable thing in the import's groups: a show, or a single row. */
export type ProblemItem = Readonly<{
  key: string;
  kind: ImportProblemKind;
  /** "Top Boy", "Wednesday: Season 2: Part 1 Recap" */
  title: string;
  /** The show's name as written, for the search box */
  query: string;
  /** `ImportRow.index` of every row it covers */
  indexes: ReadonlyArray<number>;
  /** "Two series have this name.", "A series with a similar name.", "Could not find series “Trust No One”" */
  why: string;
  candidates: ReadonlyArray<SeriesCandidate>;
  series: SeriesCandidate | null;
  episodes: ReadonlyArray<EpisodeOption>;
  /** The season label as written ("Season 2"), for "which episode was it?" */
  season: string;
}>;

export type ProblemGroups = Readonly<{
  ambiguous: ReadonlyArray<ProblemItem>;
  notFound: ReadonlyArray<ProblemItem>;
}>;

/**
 * Items for the import's groups: "Which series?" by show (most
 * rows first), "Not found" by show for unknown series and by row for unknown
 * episodes and failed writes (in arrival order). `round` keeps the keys of
 * follow-up problems (from a fix) apart from the first ones.
 */
export function problemGroups(
  problems: ReadonlyArray<ImportProblem>,
  round = 0,
): ProblemGroups {
  const suffix = round > 0 ? `#${round}` : '';
  const ambiguous = new Map<string, { item: ProblemItem; indexes: number[] }>();
  const series = new Map<string, { item: ProblemItem; indexes: number[] }>();
  const notFound: Array<{ item: ProblemItem; indexes: number[] }> = [];

  for (const problem of problems) {
    const title = problem.row.title;
    const base = {
      candidates: problem.candidates ?? [],
      episodes: problem.episodes ?? [],
      kind: problem.kind,
      query: title,
      season: problem.row.season,
      series: problem.series ?? null,
    };
    if (problem.kind === 'ambiguous' || problem.kind === 'series-not-found') {
      const groups = problem.kind === 'ambiguous' ? ambiguous : series;
      const key = `${problem.kind === 'ambiguous' ? 'amb' : 'sn'}:${normalise(title)}${suffix}`;
      const group = groups.get(key);
      if (group) {
        group.indexes.push(problem.index);
        continue;
      }
      const entry = {
        indexes: [problem.index],
        item: {
          ...base,
          indexes: [],
          key,
          title: problem.kind === 'ambiguous' ? title : rowLabel(problem.row),
          why:
            problem.kind === 'ambiguous'
              ? `${shareLine(title, problem.candidates)}.`
              : `Could not find series “${title}”`,
        },
      };
      groups.set(key, entry);
      if (problem.kind === 'series-not-found') {
        notFound.push(entry);
      }
      continue;
    }
    notFound.push({
      indexes: [problem.index],
      item: {
        ...base,
        indexes: [],
        key: `${problem.kind === 'failed' ? 'fail' : 'en'}:${problem.index}${suffix}`,
        title: rowLabel(problem.row),
        why:
          problem.kind === 'failed'
            ? 'Couldn’t save this one'
            : `Could not find episode “${problem.row.episode}”`,
      },
    });
  }

  const finish = ({
    item,
    indexes,
  }: {
    item: ProblemItem;
    indexes: number[];
  }) => ({
    ...item,
    indexes,
    title:
      item.kind === 'series-not-found' && indexes.length > 1
        ? item.query
        : item.title,
  });

  return {
    ambiguous: [...ambiguous.values()]
      .sort((a, b) => b.indexes.length - a.indexes.length)
      .map(finish),
    notFound: notFound.map(finish),
  };
}

/** A picked candidate as the toast names it: "Top Boy (2019)", else its title */
export const pickedSeriesLabel = (
  item: ProblemItem,
  candidate: SeriesCandidate,
): string =>
  candidate.year ? seriesLabel(item.query, candidate.year) : candidate.title;

/** A picked episode as the toast names it: "Wednesday S02E01" */
export const pickedEpisodeLabel = (
  series: SeriesCandidate,
  episode: EpisodeOption,
): string => `${series.title} ${episodeCode(episode)}`;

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
  const where = item.season ? ` · ${item.season}` : '';
  return `${name}${where}: which episode was it?`;
};

/** An episode's chip: "E01 · Pilot" */
export const episodeChipLabel = (episode: EpisodeOption): string =>
  `${shortCode(episode.episodeNumber)} · ${episode.title}`;
