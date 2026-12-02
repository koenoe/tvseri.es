import { NETWORK_SECOND_SEASON_MONTHS } from '@tvseri.es/constants';
import type { ReturnConfidence, ReturnEstimate } from '@tvseri.es/schemas';

type ReturnInput = Readonly<{
  /** Every regular season's start, YYYY-MM-DD or ISO ('' when undated) */
  premieres: ReadonlyArray<string>;
  /** The coming season's episodes, when TMDB lists it without a date */
  listedEpisodes?: number;
  /** The show's (first) network: a one-season show's usual gap */
  network?: Readonly<{ id: number; name: string }> | null;
}>;

/** No estimate, and why: `irregular` when the gaps rule it out (rule 3) */
export type ReturnOutlook = Readonly<{
  estimate: ReturnEstimate | null;
  irregular?: Readonly<{ max: number; min: number }>;
}>;

const DAY = 86_400_000;
const MONTH_DAYS = 30.44;
/** Rule 2: a show's rhythm changes, so only its latest gaps count */
const GAPS_COUNTED = 4;
/** Rule 3 */
const MAX_GAP = 48;
const MAX_SPREAD = 18;
/** Rule 8 */
const NETWORK_SPREAD = 6;
/** Rule 7 */
const LISTED_EPISODES = 4;

/** A month as a count (year × 12 + month index), so windows are sums */
type MonthIndex = number;

const monthIndexOf = (time: number): MonthIndex => {
  const date = new Date(time);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};

const yearOf = (index: MonthIndex) => Math.floor(index / 12);
/** 1–12 */
const monthOf = (index: MonthIndex) => (index % 12) + 1;

const toMonth = (index: MonthIndex) =>
  `${yearOf(index)}-${String(monthOf(index)).padStart(2, '0')}`;

/** Rule 1: the regular seasons' starts that have passed, oldest first, a day once */
const premieresOf = (premieres: ReturnInput['premieres'], now: number) =>
  [
    ...new Set(
      premieres
        .map((premiere) => Date.parse(premiere.slice(0, 10)))
        .filter((start) => !Number.isNaN(start) && start <= now),
    ),
  ].sort((a, b) => a - b);

const median = (values: ReadonlyArray<number>) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

/** Months apart on the calendar's circle: December and January are one */
const monthsApart = (a: number, b: number) => {
  const apart = Math.abs(a - b);
  return Math.min(apart, 12 - apart);
};

/**
 * Rule 5: the latest premieres that all fall within a month of the last
 * one's month, when there are three or more; the month most of them share
 * (the later one on a tie) and the year the run began
 */
const sameMonthRun = (starts: ReadonlyArray<MonthIndex>) => {
  const last = starts.at(-1);
  if (last === undefined) return null;
  const run: MonthIndex[] = [];
  for (const start of [...starts].reverse()) {
    if (monthsApart(monthOf(start), monthOf(last)) > 1) break;
    run.push(start);
  }
  if (run.length < 3) return null;
  const counts = new Map<number, number>();
  for (const start of run) {
    counts.set(monthOf(start), (counts.get(monthOf(start)) ?? 0) + 1);
  }
  // `run` is newest first, so the first month to reach the top count is the later one
  const month = [...counts].reduce((best, entry) =>
    entry[1] > best[1] ? entry : best,
  )[0];
  return {
    month,
    months: [...counts.keys()].sort((a, b) => a - b),
    since: yearOf(run.at(-1) ?? last),
  };
};

/** The `month` (1–12) nearest the centre */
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

/** Rule 6 for a show with gaps */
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

/** Rules 2–6 and 8: the guess before it meets today, or why there is none */
const guessOf = (
  starts: ReadonlyArray<number>,
  network: ReturnInput['network'],
): Guess | ReturnOutlook => {
  const months = starts.map(monthIndexOf);
  const last = months.at(-1) ?? 0;
  const gaps = starts
    .slice(1)
    .map((start, index) =>
      Math.round((start - (starts[index] ?? start)) / DAY / MONTH_DAYS),
    )
    .filter((gap) => gap > 0)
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

  const centre = last + Math.round(median(gaps));
  const run = sameMonthRun(months.slice(-(GAPS_COUNTED + 1)));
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
 * premieres (board 5's ten rules): null before a season has started.
 * `centre` is the show's rhythm, which the order sorts on, so a show that
 * is due sorts first; the window is what the words say, never before next
 * month. A window that has passed is late: no new guess.
 */
export const returnOutlook = (
  input: ReturnInput,
  now: number,
): ReturnOutlook | null => {
  const starts = premieresOf(input.premieres, now);
  if (starts.length === 0) return null;
  const guess = guessOf(starts, input.network);
  if ('estimate' in guess) return guess;

  const nextMonth = monthIndexOf(now) + 1;
  // Rule 10 before rule 4: a window that ends this month has passed
  const late = guess.to < nextMonth;
  const listed =
    !late && (input.listedEpisodes ?? 0) >= LISTED_EPISODES
      ? input.listedEpisodes
      : undefined;
  const confidence = late
    ? 'low'
    : listed
      ? STEP_UP[guess.confidence]
      : guess.confidence;
  return {
    estimate: {
      basis: guess.basis,
      centre: toMonth(guess.centre),
      confidence,
      late,
      ...(listed && { listed }),
      window: {
        from: toMonth(late ? guess.from : Math.max(guess.from, nextMonth)),
        to: toMonth(guess.to),
      },
    },
  };
};

/** `returnOutlook`'s estimate: null when there is none to give */
export const returnEstimate = (
  input: ReturnInput,
  now: number,
): ReturnEstimate | null => returnOutlook(input, now)?.estimate ?? null;
