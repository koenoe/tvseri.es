import type { Premiere, PremiereKind } from '@tvseri.es/schemas';
import { premiereLabel, releaseLabel } from '@/components/ticket/ticketText';
import { countdownOf, type StubUnit, stubUnit } from '@/lib/format/countdown';
import { WEEKDAY_PATTERN } from '@/lib/format/date';

import { formatDay } from '@/lib/format/datePattern';

/**
 * Dates are `YYYY-MM-DD` calendar days (written the same in every time zone),
 * and `daysAway` is the API's count from the day the list was built, so the
 * server and the browser always agree.
 */

export type TicketStub = Readonly<{
  /** null for Tonight, which shows the dot instead */
  count: number | null;
  unit: StubUnit | 'Tonight';
}>;

/**
 * The stub: Tonight, 1 day, 6 days, then whole weeks (21 days = 3 weeks),
 * then months (the shared `countdownOf` rule; the 60-day list stays in weeks)
 */
export function ticketStub(daysAway: number): TicketStub {
  const { count, unit } = countdownOf(daysAway);
  if (unit === 'today') {
    return { count: null, unit: 'Tonight' };
  }
  return { count, unit: stubUnit(count, unit) };
}

/**
 * The body's date: always the day itself ("Thu Nov 12"), also on the day,
 * because the stub beside it already counts down (Tonight, 3 days)
 */
export function ticketDate(date: string): string {
  return formatDay(date, WEEKDAY_PATTERN);
}

export const kindLabel = (kind: PremiereKind, seasonNumber: number) =>
  kind === 'new-series' ? 'New series' : premiereLabel(seasonNumber);

/**
 * The ticket link's name: "Dept. Q, Season 2 premiere, Thu Nov 12, full
 * season, on Netflix". On the day it starts the date with Tonight, the
 * stub's word: the stub is hidden from screen readers.
 */
export function ticketLabel(premiere: Premiere): string {
  const release = releaseLabel(premiere.release);
  const network = premiere.series.network?.name;
  return [
    premiere.series.title,
    kindLabel(premiere.kind, premiere.seasonNumber),
    premiere.daysAway <= 0 ? 'Tonight' : undefined,
    ticketDate(premiere.date),
    release?.toLowerCase(),
    network ? `on ${network}` : undefined,
  ]
    .filter(Boolean)
    .join(', ');
}
