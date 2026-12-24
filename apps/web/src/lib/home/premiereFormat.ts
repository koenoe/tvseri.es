import type { Premiere } from '@tvseri.es/schemas';
import { premiereLabel } from '@/components/ticket/ticketText';
import { WEEKDAY_PATTERN } from '@/lib/format/date';

import { formatDay } from '@/lib/format/datePattern';

/**
 * Dates are `YYYY-MM-DD` calendar days (written the same in every time zone),
 * and `daysAway` counts from the page's day, so the server and the browser
 * always agree.
 */

/**
 * The date: always the day itself ("Thu Nov 12"), also on the day, because the
 * stub beside it already counts down (Today, 3 days)
 */
export function ticketDate(date: string): string {
  return formatDay(date, WEEKDAY_PATTERN);
}

/**
 * What opens: whole on the lead ("Season 6 premiere", "Series premiere"); a
 * small ticket is narrow, and its row says it is premieres ("Season 6", "New
 * series")
 */
export function premiereWords({
  kind,
  lead,
  seasonNumber,
}: Pick<Premiere, 'kind' | 'lead' | 'seasonNumber'>): string {
  const isNew = kind === 'new-series';
  if (lead) {
    return premiereLabel(isNew ? null : seasonNumber);
  }
  return isNew ? 'New series' : `Season ${seasonNumber}`;
}

/**
 * The ticket link's name: "Dept. Q, Season 2, Thu Nov 12, on Netflix". On the
 * day it starts the date with Today, the stub's word: the stub is hidden from
 * screen readers.
 */
export function ticketLabel(premiere: Premiere): string {
  const network = premiere.series.network?.name;
  return [
    premiere.series.title,
    premiereWords(premiere),
    premiere.daysAway <= 0 ? 'Today' : undefined,
    ticketDate(premiere.date),
    network ? `on ${network}` : undefined,
  ]
    .filter(Boolean)
    .join(', ');
}
