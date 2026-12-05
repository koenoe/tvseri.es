/** The months as the UI writes them, by `getMonth()` / `getUTCMonth()` index: "January" */
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** "November", for a `YYYY-MM` month or a `YYYY-MM-DD` day */
export const monthName = (isoMonthOrDay: string) =>
  MONTH_NAMES[Number(isoMonthOrDay.slice(5, 7)) - 1] ?? '';

/** The weekdays as the UI writes them, by `getDay()` / `getUTCDay()` index: "Sunday" */
export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/** "Sun", by weekday index */
export const SHORT_WEEKDAYS = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

/** "Jan", by month index */
export const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
