import { NETWORK_SECOND_SEASON_MONTHS } from '@tvseri.es/constants';
import type {
  ReturnConfidence,
  ReturnEstimate,
  ReturnOutlook,
} from '@tvseri.es/schemas';

import {
  calendarMonthOf,
  type MonthIndex,
  monthIndexAt,
  toYearMonth,
  yearOf,
} from '../time/yearMonth';

type ReturnInput = Readonly<{
  /** Every regular season's start, YYYY-MM-DD or ISO ('' when undated) */
  premieres: ReadonlyArray<string>;
  /** The coming season's episodes, when TMDB lists it without a date */
  listedEpisodes?: number;
  /** The show's (first) network: a one-premiere show's usual gap */
  network?: Readonly<{ id: number; name: string }> | null;
}>;

const DAY = 86_400_000;
const MONTH_DAYS = 30.44;
/** A show's rhythm changes: only its latest gaps count */
const GAPS_COUNTED = 4;
/** No guess past a gap of four years, or gaps that differ by a year and a half */
const MAX_GAP = 48;
const MAX_SPREAD = 18;
/** A one-premiere show: its network's usual gap, give or take half a year */
const NETWORK_SPREAD = 6;
/** A coming season listed with this many episodes is a step more certain */
const LISTED_EPISODES = 4;
/** Yearly: each gap about a year */
const YEARLY = { max: 13, min: 11 } as const;
/** Three yearly premieres in the same month, give or take one, make a pattern */
const PATTERN_LENGTH = 3;

type Premiere = Readonly<{ month: MonthIndex; time: number }>;

const gapOf = (from: Premiere, to: Premiere) =>
  Math.round((to.time - from.time) / DAY / MONTH_DAYS);

/**
 * The regular seasons' starts that have passed, oldest first. Seasons that
 * premiered in the same month, or less than half a month apart, are one
 * premiere: no gap rounds to nothing.
 */
const premieresOf = (
  premieres: ReturnInput['premieres'],
  now: number,
): ReadonlyArray<Premiere> => {
  const times = premieres
    .map((premiere) => Date.parse(premiere.slice(0, 10)))
    .filter((time) => !Number.isNaN(time) && time <= now)
    .sort((a, b) => a - b);
  const merged: Premiere[] = [];
  for (const time of times) {
    const premiere = { month: monthIndexAt(time), time };
    const previous = merged.at(-1);
    if (
      previous &&
      (previous.month === premiere.month || gapOf(previous, premiere) === 0)
    ) {
      continue;
    }
    merged.push(premiere);
  }
  return merged;
};

const median = (values: ReadonlyArray<number>) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

/** Months apart on the calendar's circle: December and January are one */
const monthsApart = (a: MonthIndex, b: MonthIndex) => {
  const apart = Math.abs(calendarMonthOf(a) - calendarMonthOf(b));
  return Math.min(apart, 12 - apart);
};

/**
 * A yearly pattern: the latest premieres, a year apart each, all within a
 * month of the last one's month, when there are three or more. The month
 * most of them share (the later one on a tie), every month they fell in and
 * the year the run began.
 */
const yearlyRun = (premieres: ReadonlyArray<Premiere>) => {
  const last = premieres.at(-1);
  if (!last) return null;
  const run: Premiere[] = [last];
  for (let index = premieres.length - 2; index >= 0; index -= 1) {
    const premiere = premieres[index];
    const later = run.at(-1);
    if (!premiere || !later) break;
    const gap = gapOf(premiere, later);
    if (
      gap < YEARLY.min ||
      gap > YEARLY.max ||
      monthsApart(premiere.month, last.month) > 1
    ) {
      break;
    }
    run.push(premiere);
  }
  if (run.length < PATTERN_LENGTH) return null;
  const counts = new Map<number, number>();
  for (const { month } of run) {
    const calendarMonth = calendarMonthOf(month);
    counts.set(calendarMonth, (counts.get(calendarMonth) ?? 0) + 1);
  }
  // `run` is newest first, so the first month to reach the top count is the later one
  const month = [...counts].reduce((best, entry) =>
    entry[1] > best[1] ? entry : best,
  )[0];
  return {
    month,
    months: [...counts.keys()].sort((a, b) => a - b),
    since: yearOf((run.at(-1) ?? last).month),
  };
};

/** The calendar month (1–12) nearest the centre */
const nearestOf = (month: number, centre: MonthIndex): MonthIndex => {
  const sameYear = yearOf(centre) * 12 + month - 1;
  return [sameYear - 12, sameYear, sameYear + 12].reduce((best, candidate) =>
    Math.abs(candidate - centre) < Math.abs(best - centre) ? candidate : best,
  );
};

const STEP_UP: Readonly<Record<ReturnConfidence, ReturnConfidence>> = {
  high: 'high',
  low: 'medium',
  medium: 'high',
};

/**
 * How sure the gaps make it: High with three or more gaps within 3 months
 * of each other; Medium with gaps within 9, or one gap of 14 or less
 */
const confidenceOf = (gaps: ReadonlyArray<number>): ReturnConfidence => {
  const spread = Math.max(...gaps) - Math.min(...gaps);
  if (gaps.length >= 3 && spread <= 3) return 'high';
  if (gaps.length >= 2 ? spread <= 9 : (gaps[0] ?? Infinity) <= 14) {
    return 'medium';
  }
  return 'low';
};

type Guess = Pick<ReturnEstimate, 'basis' | 'confidence'> &
  Readonly<{ centre: MonthIndex; from: MonthIndex; to: MonthIndex }>;

/** The guess before it meets today, or why there is none */
const guessOf = (
  premieres: ReadonlyArray<Premiere>,
  network: ReturnInput['network'],
): Guess | ReturnOutlook => {
  const last = premieres.at(-1)?.month ?? 0;
  const gaps = premieres
    .slice(1)
    .map((premiere, index) => gapOf(premieres[index] ?? premiere, premiere))
    .slice(-GAPS_COUNTED);

  if (gaps.length === 0) {
    const usual = network
      ? NETWORK_SECOND_SEASON_MONTHS[network.id]
      : undefined;
    if (!network || usual === undefined) return { estimate: null };
    return {
      basis: { kind: 'network', months: usual, network: network.name },
      centre: last + usual,
      confidence: 'low',
      from: last + usual - NETWORK_SPREAD,
      to: last + usual + NETWORK_SPREAD,
    };
  }

  const min = Math.min(...gaps);
  const max = Math.max(...gaps);
  if (max > MAX_GAP || max - min > MAX_SPREAD) {
    return { estimate: null, irregular: { max, min } };
  }

  // The order sorts on the median, so one long break doesn't skew it
  const centre = last + Math.round(median(gaps));
  const run = yearlyRun(premieres.slice(-(GAPS_COUNTED + 1)));
  if (run) {
    const month = nearestOf(run.month, centre);
    return {
      basis: { kind: 'month', months: run.months, since: run.since },
      centre: month,
      confidence: 'high',
      from: month,
      to: month,
    };
  }
  return {
    basis: { count: gaps.length, kind: 'gaps', max, min },
    centre,
    confidence: confidenceOf(gaps),
    from: last + min,
    to: last + max,
  };
};

/**
 * When a renewed show without a date is probably back, from its own
 * premieres: null before a season has started; no estimate, and why, when
 * they give no guess. The window is the last premiere plus the shortest to
 * the longest of its latest gaps (or a yearly pattern's month, or a
 * one-premiere show's network gap); the words come from it, never from a
 * month that has passed. Once the whole window has passed it is late: no
 * new guess, and Low. `centre` is the show's own rhythm, which the order
 * sorts on, so a show that is due sorts first.
 */
export const returnOutlook = (
  input: ReturnInput,
  now: number,
): ReturnOutlook | null => {
  const premieres = premieresOf(input.premieres, now);
  if (premieres.length === 0) return null;
  const guess = guessOf(premieres, input.network);
  if ('estimate' in guess) return guess;

  const thisMonth = monthIndexAt(now);
  const late = guess.to < thisMonth;
  const listed =
    !late && (input.listedEpisodes ?? 0) >= LISTED_EPISODES
      ? input.listedEpisodes
      : undefined;
  const confidence = late
    ? 'low'
    : listed
      ? STEP_UP[guess.confidence]
      : guess.confidence;
  // Not before next month, unless the window's last month is this one
  const from = late
    ? guess.from
    : Math.max(guess.from, Math.min(thisMonth + 1, guess.to));
  return {
    estimate: {
      basis: guess.basis,
      centre: toYearMonth(guess.centre),
      confidence,
      late,
      ...(listed && { listed }),
      window: { from: toYearMonth(from), to: toYearMonth(guess.to) },
    },
  };
};
