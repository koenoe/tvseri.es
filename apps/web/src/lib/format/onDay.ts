import { daysBetweenUtc } from '@tvseri.es/utils';

import { zonedDayKey } from './date';
import { MONTH_NAMES, WEEKDAY_NAMES } from './months';

/** Within a week either way the weekday alone says which day */
const WEEKDAY_DAYS = 6;

/**
 * A day on either side of now, in running text: "today", "tomorrow",
 * "yesterday", "on Monday" within a week, "on October 27", and "on January
 * 8, 2025" for a day of an earlier year. In the viewer's own zone.
 */
export function onDay(at: number, now: number, timeZone: string): string {
  const day = zonedDayKey(at, timeZone);
  const today = zonedDayKey(now, timeZone);
  const days = daysBetweenUtc(today, day);
  if (days === 0) {
    return 'today';
  }
  if (Math.abs(days) === 1) {
    return days > 0 ? 'tomorrow' : 'yesterday';
  }
  const date = new Date(Date.parse(day));
  if (Math.abs(days) <= WEEKDAY_DAYS) {
    return `on ${WEEKDAY_NAMES[date.getUTCDay()]}`;
  }
  const monthDay = `${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCDate()}`;
  const isEarlierYear =
    days < 0 && date.getUTCFullYear() !== new Date(today).getUTCFullYear();
  return `on ${monthDay}${isEarlierYear ? `, ${date.getUTCFullYear()}` : ''}`;
}
