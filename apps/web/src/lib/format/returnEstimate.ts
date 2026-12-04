/**
 * "Next season, probably" in words, the one place they are made (the
 * calendar's No date yet, the show page's Information, the Remote's big
 * key). Always "probably", or "later than usual" once the window has passed:
 * never a day, so a guess can't be read as a date.
 */

import {
  type MonthRange,
  type ReturnConfidence,
  type ReturnEstimate,
  seasonCode,
} from '@tvseri.es/schemas';
import {
  calendarMonthOf,
  monthIndexOf,
  plural,
  yearOf,
} from '@tvseri.es/utils';

import { MONTH_NAMES, SHORT_MONTHS } from './months';

/** The window's middle month (the earlier of two) */
const middleOf = ({ window }: ReturnEstimate) =>
  Math.floor((monthIndexOf(window.from) + monthIndexOf(window.to)) / 2);

/**
 * Early, mid- or late in the year: the same everywhere, where seasons of
 * the year flip between hemispheres
 */
const partOf = (index: number) => {
  const month = calendarMonthOf(index);
  return month <= 4 ? 'early ' : month <= 8 ? 'mid-' : 'late ';
};

/**
 * How a place writes the words: on screen short months and "2027–28" (it
 * fits a tile's line); for a screen reader months in full and "2027 or 2028"
 */
type Wording = Readonly<{
  months: ReadonlyArray<string>;
  years: (first: number, second: number) => string;
}>;

const WRITTEN: Wording = {
  months: SHORT_MONTHS,
  years: (first, second) => `${first}–${String(second).slice(-2)}`,
};

const SPOKEN: Wording = {
  months: MONTH_NAMES,
  years: (first, second) => `${first} or ${second}`,
};

/** Low: the year, or the two years holding most of the window */
const yearsOf = ({ window }: ReturnEstimate, wording: Wording) => {
  const from = monthIndexOf(window.from);
  const to = monthIndexOf(window.to);
  const first = yearOf(from);
  if (yearOf(to) === first) return String(first);
  const monthsIn = (year: number) =>
    Math.max(0, Math.min(to, year * 12 + 11) - Math.max(from, year * 12) + 1);
  let best = first;
  for (let year = first + 1; year < yearOf(to); year += 1) {
    if (
      monthsIn(year) + monthsIn(year + 1) >
      monthsIn(best) + monthsIn(best + 1)
    ) {
      best = year;
    }
  }
  return wording.years(best, best + 1);
};

/** High: the month; Medium: early, mid- or late year; Low: the year or two */
const wordsOf = (estimate: ReturnEstimate, wording: Wording): string => {
  if (estimate.late) return 'later than usual';
  const middle = middleOf(estimate);
  switch (estimate.confidence) {
    case 'high':
      return `probably ${wording.months[calendarMonthOf(middle) - 1]} ${yearOf(middle)}`;
    case 'medium':
      return `probably ${partOf(middle)}${yearOf(middle)}`;
    case 'low':
      return `probably ${yearsOf(estimate, wording)}`;
  }
};

/**
 * The same guess in a phone tile's third of a row: "Mar 2027" when sure,
 * else the year or two ("2027", "2027–28"), "overdue" once its window
 * passed. The "probably" goes; the wider line keeps it.
 */
const shortWordsOf = (estimate: ReturnEstimate): string => {
  if (estimate.late) return 'overdue';
  const middle = middleOf(estimate);
  switch (estimate.confidence) {
    case 'high':
      return `${SHORT_MONTHS[calendarMonthOf(middle) - 1]} ${yearOf(middle)}`;
    case 'medium':
      return String(yearOf(middle));
    case 'low':
      return yearsOf(estimate, WRITTEN);
  }
};

/** "S04 · Jan 2027", "S04 · 2027", "S04 · overdue": `estimateLine` for a phone tile */
export const estimateShort = (season: number, estimate: ReturnEstimate) =>
  `${seasonCode(season)} · ${shortWordsOf(estimate)}`;

/** "probably Jan 2027", "probably mid-2027", "probably 2027–28", "later than usual" */
export const estimateWords = (estimate: ReturnEstimate) =>
  wordsOf(estimate, WRITTEN);

/** "S04 · probably 2027": the season (the tile colours its code) and the words */
export const estimateLine = (season: number, estimate: ReturnEstimate) => {
  const code = seasonCode(season);
  const words = estimateWords(estimate);
  return { code, text: `${code} · ${words}`, words };
};

const CONFIDENCE: Readonly<Record<ReturnConfidence, string>> = {
  high: 'High',
  low: 'Low',
  medium: 'Medium',
};

/** "High confidence" */
export const confidenceLabel = (confidence: ReturnConfidence) =>
  `${CONFIDENCE[confidence]} confidence`;

/**
 * The estimate as a screen reader says it, where the meter has no words:
 * "Season 4, probably January 2027, high confidence"
 */
const estimateSpoken = (season: number, estimate: ReturnEstimate) =>
  `Season ${season}, ${wordsOf(estimate, SPOKEN)}, ${confidenceLabel(estimate.confidence).toLowerCase()}`;

/**
 * What the Remote's big key needs of a next season's estimate, and only
 * that: the line it shows, how sure (the meter), and both in words for a
 * screen reader
 */
export const estimateNote = (season: number, estimate: ReturnEstimate) => ({
  confidence: estimate.confidence,
  spoken: estimateSpoken(season, estimate),
  text: estimateLine(season, estimate).text,
});

export type EstimateNote = ReturnType<typeof estimateNote>;

/** "12–14 months", "13 months", "1 month" */
const monthsRange = ({ max, min }: MonthRange, joiner = '–') =>
  min === max ? plural(min, 'month') : `${min}${joiner}${max} months`;

/** "January, February or March" */
const either = (names: ReadonlyArray<string>) =>
  names.length > 1
    ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
    : (names[0] ?? '');

const monthNames = (months: ReadonlyArray<number>) =>
  either(months.map((month) => MONTH_NAMES[month - 1] ?? ''));

const basisReason = ({ basis, confidence }: ReturnEstimate) => {
  switch (basis.kind) {
    case 'month':
      return `every ${monthNames(basis.months)} since ${basis.since}`;
    case 'gaps':
      // a steady rhythm reads as one; else the spread it has
      return basis.count >= 3 && confidence === 'high'
        ? `a season every ${monthsRange(basis)}`
        : `seasons ${monthsRange(basis)} apart`;
    case 'network':
      return `one season; ${basis.network}’s usual gap`;
  }
};

/**
 * Why, as it runs on after the confidence ("Low confidence · seasons
 * 16–28 months apart"). A late one says when it was due: the month it
 * comes back in every year, or the end of its window.
 */
export const estimateReason = (estimate: ReturnEstimate): string => {
  const { basis, late, listed, window } = estimate;
  if (late) {
    if (basis.kind === 'month') {
      return `usually back in ${monthNames(basis.months)}`;
    }
    const end = monthIndexOf(window.to);
    return `expected by ${SHORT_MONTHS[calendarMonthOf(end) - 1]} ${yearOf(end)}`;
  }
  const reason = basisReason(estimate);
  return listed ? `${reason}; ${plural(listed, 'episode')} listed` : reason;
};

/** No estimate: its gaps ran too far apart, or one premiere and no network's usual gap */
export const noEstimateReason = (irregular: MonthRange | undefined) => {
  if (!irregular) return 'One season, no rhythm yet';
  return irregular.min === irregular.max
    ? `One gap of ${monthsRange(irregular)}`
    : `Gaps ran ${monthsRange(irregular, ' to ')}`;
};
