import type {
  StatsGenreItem,
  StatsMetrics,
  StatsProviderItem,
  StatsSummary,
} from '@tvseri.es/schemas';
import { formatGrouped, plural } from '@tvseri.es/utils';
import type { YearState } from '@/lib/stats/statsYear';
import { formatStatsRuntime } from './format';
import type { YearSoFarStats } from './yearSoFar';

/** A run of the sentence; `strong` runs are drawn white and 600 */
export type SentencePart = Readonly<{ text: string; strong?: boolean }>;

const more = (current: number, previous: number, word: string) =>
  current > previous
    ? `More ${word}`
    : current < previous
      ? `Fewer ${word}`
      : `As many ${word}`;

/**
 * The year in one line, from the runtime and series arrows: "Fewer hours,
 * more series" (page sentence and share card). Null for a year in progress or
 * without a previous year to compare with.
 */
export function headline(
  summary: StatsSummary,
  state: YearState,
): string | null {
  const { current, previous } = summary;
  if (state !== 'finished' || previous.episodeCount === 0) {
    return null;
  }
  const hours = more(current.totalRuntime, previous.totalRuntime, 'hours');
  const shows = more(current.seriesCount, previous.seriesCount, 'series');
  return `${hours}, ${shows.charAt(0).toLowerCase()}${shows.slice(1)}`;
}

/** The best of a list by count, most first (the API's order isn't promised) */
const top = <T extends Readonly<{ count: number }>>(
  items: ReadonlyArray<T>,
  take: number,
) => [...items].sort((a, b) => b.count - a.count).slice(0, take);

/** The two genres a year's sentence names */
export const topGenres = (genres: ReadonlyArray<StatsGenreItem>) =>
  top(genres, 2).map((item) => item.genre);

/** The service a year's sentence names, if any */
export const topProvider = (providers: ReadonlyArray<StatsProviderItem>) =>
  top(providers, 1)[0]?.name ?? null;

type SentenceInput = Readonly<{
  summary: StatsSummary;
  state: YearState;
  joinedYear: number;
  year: number;
  username: string;
  /** `topGenres` */
  genres: ReadonlyArray<string>;
  /** `topProvider` */
  provider: string | null;
  longestStreakYet: boolean;
}>;

const totals = (
  current: Pick<StatsMetrics, 'episodeCount' | 'seriesCount' | 'totalRuntime'>,
  soFar: boolean,
): ReadonlyArray<SentencePart> => [
  { strong: true, text: formatGrouped(current.episodeCount) },
  { text: ` ${current.episodeCount === 1 ? 'episode' : 'episodes'} of ` },
  { strong: true, text: formatGrouped(current.seriesCount) },
  { text: ` series${soFar ? ' so far' : ''}, ` },
  { strong: true, text: formatStatsRuntime(current.totalRuntime) },
  { text: ' of TV.' },
];

const mostly = (
  genres: ReadonlyArray<string>,
  provider: string | null,
): ReadonlyArray<SentencePart> => {
  const [first, second] = genres;
  const parts: SentencePart[] = [];
  if (first) {
    parts.push({ text: ' Mostly ' }, { strong: true, text: first });
    if (second) {
      parts.push({ text: ' and ' }, { strong: true, text: second });
    }
  }
  if (provider) {
    parts.push(
      { text: first ? ', mostly on ' : ' Mostly on ' },
      { strong: true, text: provider },
    );
  }
  return parts.length > 0 ? [...parts, { text: '.' }] : [];
};

/** "…: 71 series, and a 42-day streak, the longest yet." (the cyan tiles) */
const comparison = (
  summary: StatsSummary,
  line: string,
  longestStreakYet: boolean,
): ReadonlyArray<SentencePart> => {
  const { current, previous } = summary;
  const ups: SentencePart[][] = [];
  if (current.seriesCount > previous.seriesCount) {
    ups.push([
      {
        strong: true,
        text: plural(current.seriesCount, 'series'),
      },
    ]);
  }
  if (current.longestStreak > previous.longestStreak) {
    ups.push([
      { text: 'a ' },
      {
        strong: true,
        text: `${formatGrouped(current.longestStreak)}-day streak`,
      },
      ...(longestStreakYet ? [{ text: ', the longest yet' }] : []),
    ]);
  }
  if (ups.length === 0) {
    return [{ text: ` ${line}.` }];
  }
  return [
    { text: ` ${line}: ` },
    ...ups.flatMap((up, index) =>
      index === 0 ? up : [{ text: ', and ' }, ...up],
    ),
    { text: '.' },
  ];
};

/**
 * The header sentence: totals, then the joining year's
 * line, or the genres and provider and, for a finished year, the comparison
 * with the year before. Owner-neutral: it names the user, never "you".
 */
export function yearSentence(
  input: SentenceInput,
): ReadonlyArray<SentencePart> {
  const { summary, state } = input;
  const soFar = state === 'current';
  if (summary.current.episodeCount === 0) {
    return [{ text: `Nothing logged in ${input.year}${soFar ? ' yet' : ''}.` }];
  }
  const start = totals(summary.current, soFar);
  if (input.year === input.joinedYear && !soFar) {
    return [
      ...start,
      { text: ` The year ${input.username} joined tvseri.es.` },
    ];
  }
  const line = headline(summary, state);
  return [
    ...start,
    ...mostly(input.genres, input.provider),
    ...(line ? comparison(summary, line, input.longestStreakYet) : []),
  ];
}

/** The app's line under "{year} so far": the year in progress, in one line */
export const yearSoFarSentence = ({
  episodes,
  genres,
  provider,
  runtime,
  series,
}: YearSoFarStats): ReadonlyArray<SentencePart> => [
  ...totals(
    { episodeCount: episodes, seriesCount: series, totalRuntime: runtime },
    true,
  ),
  ...mostly(genres, provider),
];

export const sentenceText = (parts: ReadonlyArray<SentencePart>) =>
  parts.map((part) => part.text).join('');
