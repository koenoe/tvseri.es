import type {
  Calendar,
  CalendarDay,
  CalendarEpisode,
  CalendarShow,
  CalendarTicket,
} from '@tvseri.es/schemas';
import { spokenAirDate } from '@/lib/format/airDate';
import { monthName } from '@/lib/format/months';

import { monthOf } from './calendarDates';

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

/** A ticket with its show; `ticket.held` is grey on its day */
export type DayTicket = Readonly<{
  show: CalendarShow;
  ticket: GridTicket;
}>;

/** One day with episodes, as its cell and its popover draw it */
export type CalendarDayModel = Readonly<{
  date: string;
  daysToGo: number;
  /** The API's words for it: "4 series · 3 premieres" */
  summary: string;
  /** In the API's order: premieres, then finales, then the rest; held ones last */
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
    const tickets = day.tickets.flatMap((ticket) => {
      const show = shows.get(ticket.seriesId);
      return show ? [{ show, ticket }] : [];
    });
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
      behindHeld: behind.map(({ ticket }) => ticket.held),
      date: day.date,
      daysToGo: day.daysToGo,
      episodes,
      lead: first.show,
      leadHeld: first.ticket.held,
      mark: first.ticket.held ? null : MARK[first.ticket.kind],
      marks: shown.map(({ ticket }) =>
        ticket.held ? 'held' : MARK[ticket.kind],
      ),
      summary: day.summary,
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
      monthOf(day.date) === month &&
      day.tickets.some(({ ticket }) => ticket.held),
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

/** The month's words, as the API says them */
export const monthSummary = (data: CalendarData, month: string) =>
  data.months.find((entry) => entry.month === month)?.summary ?? '';

/** Whether anything is dated in this month or after it */
export const datedFrom = (calendar: CalendarModel, month: string) =>
  calendar.dated.some((iso) => monthOf(iso) >= month);

/** Today's button: "Today, Thursday November 19" */
export const todayName = (calendar: CalendarModel) =>
  `Today, ${spokenAirDate(calendar.today)}`;

/**
 * A day's name for its button: "Friday December 4, 4 series · 3 premieres:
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
    .map(({ show, ticket }) =>
      ticket.held ? `${show.title}, waiting for the full season` : show.title,
    )
    .join(', ');
  const what = day
    ? `, ${day.summary}: ${names}`
    : iso < calendar.today
      ? ''
      : ', nothing airs';
  const opens = opensMonth ? ` (opens ${monthName(opensMonth)})` : '';
  return `${spokenAirDate(iso)}${what}${opens}`;
}
