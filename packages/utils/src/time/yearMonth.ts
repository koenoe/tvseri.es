/**
 * Calendar months as YYYY-MM, and as a count of months (year × 12 + the
 * 0-based month) so windows and gaps are sums. Read in UTC, as TMDB's air
 * dates are bare days.
 */

export type YearMonth = string;

/** A month as a count: one more is the next month, across years */
export type MonthIndex = number;

export const monthIndexOf = (month: YearMonth): MonthIndex =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;

export const yearOf = (index: MonthIndex) => Math.floor(index / 12);

/** 1–12 */
export const calendarMonthOf = (index: MonthIndex) => (index % 12) + 1;

export const toYearMonth = (index: MonthIndex): YearMonth =>
  `${yearOf(index)}-${String(calendarMonthOf(index)).padStart(2, '0')}`;

/** The month a time falls in */
export const monthIndexAt = (time: number): MonthIndex => {
  const date = new Date(time);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};

export const yearMonthOf = (time: number): YearMonth =>
  toYearMonth(monthIndexAt(time));

export const addMonths = (month: YearMonth, months: number): YearMonth =>
  toYearMonth(monthIndexOf(month) + months);
