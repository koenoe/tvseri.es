import type {
  Calendar,
  CalendarDay,
  CalendarMonth,
  CalendarTicket,
} from '@tvseri.es/schemas';

import { formatGrouped, plural } from '../text/count';
import { addMonths } from '../time/yearMonth';

/** The calendar as built, before it is put in words */
export type Unworded = Omit<Calendar, 'days' | 'months' | 'summary'> &
  Readonly<{ days: ReadonlyArray<Omit<CalendarDay, 'summary'>> }>;

type Counts = Readonly<{
  episodes: number;
  finales: number;
  premieres: number;
  shows: number;
}>;

const monthOf = (iso: string) => iso.slice(0, 7);

function countTickets(tickets: ReadonlyArray<CalendarTicket>): Counts {
  const shows = new Set<number>();
  let episodes = 0;
  let premieres = 0;
  let finales = 0;
  for (const ticket of tickets) {
    shows.add(ticket.seriesId);
    episodes += ticket.episodes.length;
    premieres += ticket.kind === 'season-premiere' ? 1 : 0;
    finales += ticket.kind === 'season-finale' ? 1 : 0;
  }
  return { episodes, finales, premieres, shows: shows.size };
}

/**
 * "4 series · 3 premieres", "1 series · 6 episodes · 1 premiere", and on a
 * binge day "1 series · 1 finale · all of Tulsa King S4 out"
 */
function daySummary(
  { date, tickets }: Omit<CalendarDay, 'summary'>,
  titleOf: (seriesId: number) => string | undefined,
): string {
  const counts = countTickets(tickets);
  return [
    plural(counts.shows, 'series'),
    counts.episodes > counts.shows ? plural(counts.episodes, 'episode') : '',
    counts.premieres ? plural(counts.premieres, 'premiere') : '',
    counts.finales ? plural(counts.finales, 'finale') : '',
    ...tickets.map((ticket) =>
      ticket.allOut?.date === date
        ? `all of ${titleOf(ticket.seriesId)} S${ticket.season} out`
        : '',
    ),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** A month's tickets; this month's only from today on (what is still to come) */
function monthTickets(calendar: Unworded, month: string) {
  const from = month === monthOf(calendar.today) ? calendar.today : '';
  return calendar.days
    .filter(({ date }) => monthOf(date) === month && date >= from)
    .flatMap(({ tickets }) => tickets);
}

/**
 * Under the month's name: "33 episodes this month · 8 series · 5 premieres";
 * this month counts what is still to come
 */
function monthOfCalendar(calendar: Unworded, month: string): CalendarMonth {
  const counts = countTickets(monthTickets(calendar, month));
  if (counts.episodes === 0) {
    // this month's days that have gone are still on its grid
    const dated = calendar.days.some(({ date }) => monthOf(date) === month);
    return {
      month,
      shows: 0,
      summary: dated ? 'Nothing left this month' : 'Nothing dated this month',
    };
  }
  const current = month === monthOf(calendar.today);
  return {
    month,
    shows: counts.shows,
    summary: [
      `${plural(counts.episodes, 'episode')} ${current ? 'still to come ' : ''}this month`,
      plural(counts.shows, 'series'),
      counts.premieres ? plural(counts.premieres, 'premiere') : '',
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

/** Every month from `from` to `to` */
function monthsOf(calendar: Unworded): ReadonlyArray<string> {
  const months = [monthOf(calendar.from)];
  for (
    let month = addMonths(monthOf(calendar.from), 1);
    month <= monthOf(calendar.to);
    month = addMonths(month, 1)
  ) {
    months.push(month);
  }
  return months;
}

/** How many shows have no date yet, both groups */
export const noDateCount = ({ listed, renewed }: Calendar['noDateYet']) =>
  listed.length + renewed.length;

/** Nothing at all: no dates and nothing waiting (the empty page) */
export const isEmptyCalendar = (
  calendar: Readonly<{
    days: ReadonlyArray<unknown>;
    noDateYet: Calendar['noDateYet'];
  }>,
) => calendar.days.length === 0 && noDateCount(calendar.noDateYet) === 0;

/**
 * "4 series this month · 26 no date yet": the shows still to come this
 * month and the shows with no date yet; "Nothing yet" with no dates and
 * nothing waiting
 */
function calendarSummary(
  calendar: Unworded,
  thisMonth: CalendarMonth | undefined,
): string {
  if (isEmptyCalendar(calendar)) {
    return 'Nothing yet';
  }
  const noDate = noDateCount(calendar.noDateYet);
  const shows = thisMonth?.shows ?? 0;
  const parts = [
    shows ? `${plural(shows, 'series')} this month` : '',
    noDate ? `${formatGrouped(noDate)} no date yet` : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Nothing this month';
}

/**
 * The calendar's counted words, worked out where the answer is built so
 * every client says the same: each day's, each month's (all of them, dated
 * or not) and the page's head
 */
export function withCalendarWords(calendar: Unworded): Calendar {
  const titles = new Map(
    calendar.shows.map((show) => [show.seriesId, show.title]),
  );
  const titleOf = (seriesId: number) => titles.get(seriesId);
  const months = monthsOf(calendar).map((month) =>
    monthOfCalendar(calendar, month),
  );
  const today = monthOf(calendar.today);
  return {
    ...calendar,
    days: calendar.days.map((day) => ({
      ...day,
      summary: daySummary(day, titleOf),
    })),
    months,
    summary: calendarSummary(
      calendar,
      months.find(({ month }) => month === today),
    ),
  };
}
