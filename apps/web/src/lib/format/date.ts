import { zonedParts } from '@tvseri.es/utils';
import {
  MONTH_NAMES,
  SHORT_MONTHS,
  SHORT_WEEKDAYS,
  WEEKDAY_NAMES,
} from './months';
import { pad2 } from './pad2';

/**
 * THE order every page writes a date in, decided in this one place:
 * `'us'` is "Nov 8", "Nov 8, 2026", "Fri Nov 13"; `'uk'` is "8 Nov",
 * "8 Nov 2026", "Fri 13 Nov". Month-year ("Jun 2024") is the same in both.
 * Every formatter below, and the patterns and helpers other modules need,
 * derive from it; no caller writes an order of its own.
 */
export const DATE_ORDER: DateOrder = 'us';

export type DateInput = string | number | Date;

/** A bare YYYY-MM-DD is a UTC day */
export const toDate = (value: DateInput): Date =>
  value instanceof Date ? value : new Date(value);

const partsOf = (formatter: Intl.DateTimeFormat, date: Date) =>
  Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );

// Made on first use: building an Intl formatter loads its locale data,
// which every page that imports this module would pay on load
let monthYear: Intl.DateTimeFormat | undefined;

/**
 * "Mar 2025" ("Sep", never "Sept"), read in UTC:
 * a bare YYYY-MM-DD is a UTC day. Throws on an invalid date.
 */
export function formatMonthYear(value: DateInput): string {
  monthYear ??= new Intl.DateTimeFormat('en-US', {
    month: 'short',
    timeZone: 'UTC',
    year: 'numeric',
  });
  const parts = partsOf(monthYear, toDate(value));
  return `${parts.month} ${parts.year}`;
}

/** "December 2026": `formatMonthYear` as a screen reader should say it, in UTC */
export function formatMonthYearSpoken(value: DateInput): string {
  const date = toDate(value);
  return `${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** A calendar day as numbers: `month` is 0-based, like `getMonth()` */
export type DayParts = Readonly<{ day: number; month: number; year: number }>;

export type DateOrder = 'uk' | 'us';

/** Every order-dependent writer, for one order (tests run both; the app uses `DATE_ORDER`) */
export function dateFormats(order: DateOrder) {
  const dayFirst = order === 'uk';
  const dayMonth = ({ day, month }: Pick<DayParts, 'day' | 'month'>) =>
    dayFirst
      ? `${day} ${SHORT_MONTHS[month]}`
      : `${SHORT_MONTHS[month]} ${day}`;
  const dayMonthYear = (parts: DayParts) =>
    dayFirst
      ? `${dayMonth(parts)} ${parts.year}`
      : `${dayMonth(parts)}, ${parts.year}`;
  const weekdayDayMonth = (
    parts: Pick<DayParts, 'day' | 'month'>,
    weekday: number,
  ): string => `${SHORT_WEEKDAYS[weekday]} ${dayMonth(parts)}`;
  return {
    dayMonth,
    dayMonthPattern: dayFirst ? 'd MMM' : 'MMM d',
    dayMonthYear,
    dayMonthYearPattern: dayFirst ? 'd MMM yyyy' : 'MMM d, yyyy',
    dayRangeText: (
      from: Pick<DayParts, 'day' | 'month'>,
      to: Pick<DayParts, 'day' | 'month'>,
    ): string => {
      const sameMonth = from.month === to.month;
      return dayFirst
        ? `${sameMonth ? from.day : dayMonth(from)} – ${dayMonth(to)}`
        : `${dayMonth(from)} – ${sameMonth ? to.day : dayMonth(to)}`;
    },
    longDayMonthYearPattern: dayFirst ? 'd MMMM yyyy' : 'MMMM d, yyyy',
    longWeekdayMonthDay: (
      parts: Pick<DayParts, 'day' | 'month'>,
      weekday: number,
    ): string =>
      dayFirst
        ? `${WEEKDAY_NAMES[weekday]} ${parts.day} ${MONTH_NAMES[parts.month]}`
        : `${WEEKDAY_NAMES[weekday]} ${MONTH_NAMES[parts.month]} ${parts.day}`,
    weekdayDayMonth,
    weekdayPattern: dayFirst ? 'EEE d MMM' : 'EEE MMM d',
    yearSuffix: (year: number): string => (dayFirst ? ` ${year}` : `, ${year}`),
  };
}

const formats = dateFormats(DATE_ORDER);

/** "Nov 8" (UK: "8 Nov") */
export const dayMonth = formats.dayMonth;

/** "Nov 8, 2025" (UK: "8 Nov 2025") */
export const dayMonthYear = formats.dayMonthYear;

/** "Fri Nov 13" (UK: "Fri 13 Nov") */
export const weekdayDayMonth = formats.weekdayDayMonth;

/** "Saturday December 27" (UK: "Saturday 27 December") */
export const longWeekdayMonthDay = formats.longWeekdayMonthDay;

/** "Nov 10 – 16", "Dec 29 – Jan 4" (UK: "10 – 16 Nov", "29 Dec – 4 Jan") */
export const dayRangeText = formats.dayRangeText;

/** The year after a day written without one: ", 2025" (UK: " 2025") */
export const yearSuffix = formats.yearSuffix;

export const DAY_MONTH_PATTERN = formats.dayMonthPattern;
export const DAY_MONTH_YEAR_PATTERN = formats.dayMonthYearPattern;
/** "August 19, 2026" (UK: "19 August 2026") */
export const LONG_DAY_MONTH_YEAR_PATTERN = formats.longDayMonthYearPattern;
export const WEEKDAY_PATTERN = formats.weekdayPattern;

export const utcParts = (date: Date): DayParts => ({
  day: date.getUTCDate(),
  month: date.getUTCMonth(),
  year: date.getUTCFullYear(),
});

export const zonedDayParts = (at: number, timeZone: string): DayParts => {
  const { day, month, year } = zonedParts(at, timeZone);
  return { day, month: month - 1, year };
};

/** A moment's calendar day in `timeZone` (IANA), as `YYYY-MM-DD` */
export const zonedDayKey = (at: number, timeZone: string): string => {
  const { day, month, year } = zonedParts(at, timeZone);
  return `${year}-${pad2(month)}-${pad2(day)}`;
};
