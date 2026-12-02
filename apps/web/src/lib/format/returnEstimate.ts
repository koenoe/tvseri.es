import type { ReturnConfidence, ReturnEstimate } from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';

import { MONTH_NAMES, SHORT_MONTHS } from './months';

/**
 * "Next season, probably" in words, the one place they are made (the
 * calendar's No date yet, the show page's Information, the Remote's big
 * key). Always "probably", or "later than usual" once the window has passed:
 * never a day, so a guess can't be read as a date.
 */

/** YYYY-MM as a count of months, so a window's middle is a sum */
const indexOf = (month: string) =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;

const yearOf = (index: number) => Math.floor(index / 12);

/** The window's middle month (the earlier of two) */
const middleOf = ({ window }: ReturnEstimate) =>
  Math.floor((indexOf(window.from) + indexOf(window.to)) / 2);

/**
 * Early, mid- or late in the year: the same everywhere, where seasons of
 * the year flip between hemispheres
 */
const partOf = (index: number) => {
  const month = index % 12;
  return month < 4 ? 'early ' : month < 8 ? 'mid-' : 'late ';
};

/** Low: the year, or the two years holding most of the window */
const yearsOf = ({ window }: ReturnEstimate) => {
  const from = indexOf(window.from);
  const to = indexOf(window.to);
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
  return `${best} or ${best + 1}`;
};

const wordsOf = (
  estimate: ReturnEstimate,
  months: ReadonlyArray<string>,
): string => {
  if (estimate.late) return 'later than usual';
  const middle = middleOf(estimate);
  switch (estimate.confidence) {
    case 'high':
      return `probably ${months[middle % 12]} ${yearOf(middle)}`;
    case 'medium':
      return `probably ${partOf(middle)}${yearOf(middle)}`;
    case 'low':
      return `probably ${yearsOf(estimate)}`;
  }
};

/** "probably Jan 2027", "probably mid-2027", "probably 2027 or 2028", "later than usual" */
export const estimateWords = (estimate: ReturnEstimate) =>
  wordsOf(estimate, SHORT_MONTHS);

/** The words for a link's name: months in full ("probably January 2027") */
export const estimateSpoken = (estimate: ReturnEstimate) =>
  wordsOf(estimate, MONTH_NAMES);

const CONFIDENCE: Readonly<Record<ReturnConfidence, string>> = {
  high: 'High',
  low: 'Low',
  medium: 'Medium',
};

/** "High confidence" */
export const confidenceLabel = (confidence: ReturnConfidence) =>
  `${CONFIDENCE[confidence]} confidence`;

/** "12–14", or "13" */
const range = (min: number, max: number) =>
  min === max ? String(min) : `${min}–${max}`;

/** "January, February or March" */
const either = (names: ReadonlyArray<string>) =>
  names.length > 1
    ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
    : (names[0] ?? '');

const basisReason = ({ basis, confidence }: ReturnEstimate) => {
  switch (basis.kind) {
    case 'month':
      return `Every ${either(basis.months.map((month) => MONTH_NAMES[month - 1] ?? ''))} since ${basis.since}`;
    case 'gaps':
      // a steady rhythm reads as one; else the spread it has
      return basis.count >= 3 && confidence === 'high'
        ? `A season every ${range(basis.min, basis.max)} months`
        : `Seasons ${range(basis.min, basis.max)} months apart`;
    case 'network':
      return `One season; ${basis.network}’s usual gap`;
  }
};

/**
 * Why: the reason line beside the confidence. A late one says when it was
 * due, the month it keeps or the end of its window
 */
export const estimateReason = (estimate: ReturnEstimate): string => {
  const { from, to } = estimate.window;
  if (estimate.late) {
    const end = indexOf(to);
    return from === to
      ? `Usually back in ${MONTH_NAMES[end % 12]}`
      : `Expected by ${SHORT_MONTHS[end % 12]} ${yearOf(end)}`;
  }
  const reason = basisReason(estimate);
  return estimate.listed
    ? `${reason}; ${plural(estimate.listed, 'episode')} listed`
    : reason;
};

/** No estimate: its gaps ran too far apart, or one season and no network's usual gap */
export const noEstimateReason = (
  irregular: Readonly<{ max: number; min: number }> | undefined,
) =>
  irregular
    ? `Gaps ran ${irregular.min} to ${irregular.max} months`
    : 'One season, no rhythm yet';
