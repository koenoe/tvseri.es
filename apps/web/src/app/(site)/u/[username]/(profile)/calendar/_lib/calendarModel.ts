import type {
  Calendar,
  CalendarDay,
  CalendarEpisode,
  CalendarShow,
  CalendarTicket,
} from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';
import { spokenAirDate } from '@/lib/format/airDate';

import { monthName, monthOf } from './calendarDates';

/** A ticket as the grid reads it: an episode's number and code, never its title */
export type GridTicket = Omit<CalendarTicket, 'episodes'> &
  Readonly<{
    episodes: ReadonlyArray<Pick<CalendarEpisode, 'code' | 'episode'>>;
  }>;

/** What the page hands the grid: everything but No date yet, its tickets narrowed */
export type CalendarData = Omit<Calendar, 'days' | 'noDateYet'> &
  Readonly<{
    days: ReadonlyArray<
      Omit<CalendarDay, 'tickets'> &
        Readonly<{ tickets: ReadonlyArray<GridTicket> }>
    >;
  }>;

export type DayTicket = Readonly<{
  show: CalendarShow;
  ticket: GridTicket;
  /**
   * A held episode: the owner waits for its season in full (grey on its
   * day); the season's binge day (`isAllOutDay`) is not held
   */
  held: boolean;
}>;

/** One day with episodes, as its cell and its popover draw it */
export type CalendarDayModel = Readonly<{
  date: string;
  daysToGo: number;
  /** In the API's order: premieres, then finales, then the rest */
  tickets: ReadonlyArray<DayTicket>;
  /** The poster on top of the cell's stack */
  lead: CalendarShow;
  /** The lead's ticket is held (grey) */
  leadHeld: boolean;
  /**
   * Up to two cards behind it, only for other shows: their posters (null: a
   * show without one). One show's several episodes are ×N alone.
   */
  behind: ReadonlyArray<string | null>;
  /** Which of `behind` are held (grey) */
  behindHeld: ReadonlyArray<boolean>;
  /** Every episode that day, across its shows: the cell's ×N */
  episodes: number;
  /** The lead's premiere dot or finale ring */
  mark: DayMark;
  /** One per show, in the API's order (held ones last): the phone's dots */
  marks: ReadonlyArray<DayMark | 'held'>;
}>;

/** A premiere's dot, a finale's ring, or null: a plain episode */
export type DayMark = 'premiere' | 'finale' | null;

/** The ticket of the day all of its season is out ("All 10 out") */
const isAllOutDay = (ticket: GridTicket, date: string) =>
  ticket.allOut?.date === date;

const isHeld = (show: CalendarShow, ticket: GridTicket, date: string) =>
  show.waiting?.season === ticket.season && !isAllOutDay(ticket, date);

export type CalendarModel = Readonly<{
  today: string;
  /** `YYYY-MM`: the months the calendar covers */
  firstMonth: string;
  lastMonth: string;
  days: ReadonlyMap<string, CalendarDayModel>;
  /** Every day with episodes, in order */
  dated: ReadonlyArray<string>;
}>;

const MARK: Readonly<Record<CalendarTicket['kind'], DayMark>> = {
  episode: null,
  'season-finale': 'finale',
  'season-premiere': 'premiere',
};

export function buildCalendar(data: CalendarData): CalendarModel {
  const shows = new Map(data.shows.map((show) => [show.seriesId, show]));
  const days = new Map<string, CalendarDayModel>();
  for (const day of data.days) {
    const all = day.tickets.flatMap((ticket) => {
      const show = shows.get(ticket.seriesId);
      return show
        ? [{ held: isHeld(show, ticket, day.date), show, ticket }]
        : [];
    });
    // what is for now leads; the held drip sits behind it, grey
    const tickets = [
      ...all.filter((entry) => !entry.held),
      ...all.filter((entry) => entry.held),
    ];
    const [first] = tickets;
    if (!first) {
      continue;
    }
    const episodes = tickets.reduce(
      (sum, { ticket }) => sum + ticket.episodes.length,
      0,
    );
    // each show once, as its first ticket (premieres and finales lead)
    const perShow = new Map<number, DayTicket>();
    for (const entry of tickets) {
      if (!perShow.has(entry.show.seriesId)) {
        perShow.set(entry.show.seriesId, entry);
      }
    }
    const shown = [...perShow.values()];
    const behind = shown.slice(1, 3);
    days.set(day.date, {
      behind: behind.map(({ show }) => show.posterImage || null),
      behindHeld: behind.map(({ held }) => held),
      date: day.date,
      daysToGo: day.daysToGo,
      episodes,
      lead: first.show,
      leadHeld: first.held,
      mark: first.held ? null : MARK[first.ticket.kind],
      marks: shown.map(({ held, ticket }) =>
        held ? 'held' : MARK[ticket.kind],
      ),
      tickets,
    });
  }
  return {
    dated: [...days.keys()].sort(),
    days,
    firstMonth: monthOf(data.from),
    lastMonth: monthOf(data.to),
    today: data.today,
  };
}

/** The month has held episodes: its legend explains the grey */
export const monthHasHeld = (calendar: CalendarModel, month: string) =>
  [...calendar.days.values()].some(
    (day) =>
      monthOf(day.date) === month && day.tickets.some((ticket) => ticket.held),
  );

export const coversMonth = (calendar: CalendarModel, month: string) =>
  month >= calendar.firstMonth && month <= calendar.lastMonth;

/**
 * A press on a day: it opens when something airs, in its own month, so a
 * day in the grid's outside rows first slides the grid there
 */
export function pickDay(
  calendar: CalendarModel,
  viewMonth: string,
  iso: string,
): Readonly<{ day: string; month: string; slide: boolean }> | null {
  if (!calendar.days.has(iso)) {
    return null;
  }
  const month = monthOf(iso);
  return { day: iso, month, slide: month !== viewMonth };
}

/** The dated day before or after `iso`, across months: the popover's ‹ › */
export function nearDated(
  calendar: CalendarModel,
  iso: string,
  step: -1 | 1,
): string | null {
  const { dated } = calendar;
  if (step > 0) {
    return dated.find((day) => day > iso) ?? null;
  }
  for (let index = dated.length - 1; index >= 0; index -= 1) {
    const day = dated[index] as string;
    if (day < iso) {
      return day;
    }
  }
  return null;
}

type Counts = Readonly<{
  episodes: number;
  finales: number;
  premieres: number;
  shows: number;
}>;

function countTickets(tickets: ReadonlyArray<GridTicket>): Counts {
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

/** "all of Tulsa King S4 out": the day all of a weekly season is out */
const allOutOf = (date: string, { show, ticket }: DayTicket) =>
  isAllOutDay(ticket, date) ? `all of ${show.title} S${ticket.season} out` : '';

/** "1 series", "7 series": the calendar's count of series, never "shows" */
export const seriesCount = (count: number) => plural(count, 'series', 'series');

/**
 * "4 series · 3 premieres", "1 series · 6 episodes · 1 premiere", and on a
 * binge day "1 series · 1 finale · all of Tulsa King S4 out"
 */
export function daySummary(day: CalendarDayModel): string {
  const counts = countTickets(day.tickets.map(({ ticket }) => ticket));
  return [
    seriesCount(counts.shows),
    counts.episodes > counts.shows ? plural(counts.episodes, 'episode') : '',
    counts.premieres ? plural(counts.premieres, 'premiere') : '',
    counts.finales ? plural(counts.finales, 'finale') : '',
    ...day.tickets.map((entry) => allOutOf(day.date, entry)),
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * A month's tickets; this month's only from today on (what is still to
 * come). The counts read the API's days, so the server can count without
 * building the grid.
 */
function monthTickets(data: CalendarData, month: string) {
  const from = month === monthOf(data.today) ? data.today : '';
  return data.days
    .filter(({ date }) => monthOf(date) === month && date >= from)
    .flatMap(({ tickets }) => tickets);
}

/** How many shows air in a month (this month: from today on) */
const showsIn = (data: CalendarData, month: string) =>
  countTickets(monthTickets(data, month)).shows;

/**
 * The page's head and whether there is a page at all: the shows still to
 * come this month, the shows with no date yet, and nothing at all (no
 * date and nothing waiting)
 */
export function calendarCounts(
  data: CalendarData,
  noDateYet: Calendar['noDateYet'],
): Readonly<{ noDate: number; nothing: boolean; showsThisMonth: number }> {
  const noDate = noDateYet.listed.length + noDateYet.renewed.length;
  return {
    noDate,
    nothing: data.days.length === 0 && noDate === 0,
    showsThisMonth: showsIn(data, monthOf(data.today)),
  };
}

/**
 * Under the month's name: "33 episodes this month · 8 series · 5 premieres";
 * this month counts what is still to come
 */
export function monthSummary(data: CalendarData, month: string): string {
  const counts = countTickets(monthTickets(data, month));
  if (counts.episodes === 0) {
    // this month's days that have gone are still on its grid
    const dated = data.days.some(({ date }) => monthOf(date) === month);
    return dated ? 'Nothing left this month' : 'Nothing dated this month';
  }
  const current = month === monthOf(data.today);
  return [
    `${plural(counts.episodes, 'episode')} ${current ? 'still to come ' : ''}this month`,
    seriesCount(counts.shows),
    counts.premieres ? plural(counts.premieres, 'premiere') : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The sidebar's months: only those with something still to come, and their shows */
export function datedMonths(
  data: CalendarData,
): ReadonlyArray<Readonly<{ month: string; shows: number }>> {
  const months = [...new Set(data.days.map(({ date }) => monthOf(date)))];
  return months
    .map((month) => ({ month, shows: showsIn(data, month) }))
    .filter(({ shows }) => shows > 0);
}

/** Whether anything is dated in this month or after it */
export const datedFrom = (calendar: CalendarModel, month: string) =>
  calendar.dated.some((iso) => monthOf(iso) >= month);

/** Today's button: "Today, Thursday November 19" */
export const todayName = (calendar: CalendarModel) =>
  `Today, ${spokenAirDate(calendar.today)}`;

/**
 * A day's name for its button: "Friday December 4, 4 shows · 3 premieres:
 * Silo, Slow Horses, The Studio, The Gilded Age"; ", nothing airs" for an
 * empty day still to come; a day of another month says it opens there
 */
export function dayLabel(
  calendar: CalendarModel,
  iso: string,
  opensMonth: string | null,
): string {
  const day = calendar.days.get(iso);
  const names = day?.tickets
    .map(({ held, show }) =>
      held ? `${show.title}, waiting for the full season` : show.title,
    )
    .join(', ');
  const what = day
    ? `, ${daySummary(day)}: ${names}`
    : iso < calendar.today
      ? ''
      : ', nothing airs';
  const opens = opensMonth ? ` (opens ${monthName(opensMonth)})` : '';
  return `${spokenAirDate(iso)}${what}${opens}`;
}
