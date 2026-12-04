import * as v from 'valibot';

import {
  AllOutDaySchema,
  TicketKindSchema,
  TicketProviderSchema,
  TicketReleaseSchema,
  WaitingForItemSchema,
} from './profile-page';
import { MonthSchema, ReturnEstimateSchema } from './return-estimate';

/** YYYY-MM-DD */
const DaySchema = v.pipe(v.string(), v.isoDate());

/**
 * What an episode is to its season. The mid-season marks and the series
 * finale come from TMDB's episode type and status, so a show TMDB editors
 * haven't marked is a plain episode or a season finale.
 */
const CalendarEpisodeKindSchema = v.picklist([
  'season-premiere',
  /** The first episode after a mid-season break */
  'mid-season-return',
  'episode',
  /** The last episode before a mid-season break */
  'mid-season-finale',
  'season-finale',
  /** The last season's finale of a show TMDB says has ended */
  'series-finale',
]);

export type CalendarEpisodeKind = v.InferOutput<
  typeof CalendarEpisodeKindSchema
>;

const CalendarEpisodeSchema = v.object({
  /** S02E43: the real number, also for a show numbered on across seasons */
  code: v.string(),
  episode: v.number(),
  kind: CalendarEpisodeKindSchema,
  /** '' when TMDB has none yet */
  title: v.string(),
});

export type CalendarEpisode = Readonly<
  v.InferOutput<typeof CalendarEpisodeSchema>
>;

/** A show on the calendar, once per response; tickets refer to it by id */
const CalendarShowSchema = v.object({
  /** A finished show's return: when the viewer finished it (ms), for "Back after 9 months" */
  finishedAt: v.optional(v.number()),
  onWatchlist: v.boolean(),
  posterImage: v.string(),
  provider: TicketProviderSchema,
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
  /**
   * The owner waits for this season in full (`waitingSeason`): its episodes are
   * held (grey) on their days but the binge day (`CalendarTicket.allOut`);
   * `movedFrom` is the binge day it was chosen with, when TMDB moved it
   */
  waiting: v.optional(
    v.object({ movedFrom: v.optional(DaySchema), season: v.number() }),
  ),
});

export type CalendarShow = Readonly<v.InferOutput<typeof CalendarShowSchema>>;

/**
 * One show's episodes on one day: the built Ticket with the show's details
 * from `shows` (its `episode` is the first of `episodes`)
 */
const CalendarTicketSchema = v.object({
  /**
   * The day its season is all out (`bingeDayOf`), on every ticket of a
   * weekly season with that day dated: "Weekly until Dec 29", and "All 10
   * out" on the ticket of that day
   */
  allOut: v.optional(AllOutDaySchema),
  /** In order; more than one is the cell's ×N */
  episodes: v.array(CalendarEpisodeSchema),
  /**
   * The owner waits for this season in full (`CalendarShow.waiting`) and
   * this isn't the day all of it is out: grey, behind the day's other tickets
   */
  held: v.boolean(),
  /** The ticket's stub: a premiere leads, then a finale, else an episode */
  kind: TicketKindSchema,
  /** How the season comes out: one day for all (`full-season`) or spread (`weekly`) */
  release: TicketReleaseSchema,
  season: v.number(),
  seriesId: v.number(),
});

export type CalendarTicket = Readonly<
  v.InferOutput<typeof CalendarTicketSchema>
>;

const CalendarDaySchema = v.object({
  /** YYYY-MM-DD, TMDB's air date */
  date: DaySchema,
  /** From `today`; negative for a day this month that has passed */
  daysToGo: v.number(),
  /**
   * What it holds: "4 series · 3 premieres", and on a binge day "1 series ·
   * 1 finale · all of Tulsa King S4 out"
   */
  summary: v.string(),
  /**
   * Premieres first, then finales, then the rest; by title within each.
   * Held tickets come after all the others, in that order among themselves.
   */
  tickets: v.array(CalendarTicketSchema),
});

export type CalendarDay = Readonly<v.InferOutput<typeof CalendarDaySchema>>;

/** One month of the window, as its header and the sidebar say it */
const CalendarMonthSchema = v.object({
  /** YYYY-MM */
  month: MonthSchema,
  /** The shows with an episode in it; this month: from today on */
  shows: v.number(),
  /**
   * "33 episodes this month · 8 series · 5 premieres"; this month counts
   * what is still to come ("Nothing left this month" once it has gone)
   */
  summary: v.string(),
});

export type CalendarMonth = Readonly<v.InferOutput<typeof CalendarMonthSchema>>;

/** A renewed show without a date, as the calendar's No date yet draws it */
const NoDateYetItemSchema = v.object({
  ...WaitingForItemSchema.entries,
  /** When it is probably back; null when its premieres give no guess */
  estimate: v.nullable(ReturnEstimateSchema),
  /**
   * Its latest season stopped partway with episodes still listed: the
   * rest of that season comes back (`nextSeason`), so no guess
   */
  resumes: v.optional(v.literal(true)),
  state: v.literal('renewed'),
});

export type NoDateYetItem = Readonly<v.InferOutput<typeof NoDateYetItemSchema>>;

/**
 * `GET /me/calendar` and `GET /user/:id/calendar`: every dated regular
 * episode of the owner's shows (watching, watchlist, finished and
 * returning) from the first of this month for 12 months, and the returning
 * shows without a date.
 */
export const CalendarSchema = v.object({
  /** Only days with tickets, in date order */
  days: v.array(CalendarDaySchema),
  /** The first day covered: the first of this month */
  from: DaySchema,
  /** Every month covered, in order, dated or not */
  months: v.array(CalendarMonthSchema),
  /**
   * Finished shows renewed without a date, each group likeliest back first
   * (`byExpectedReturn`): `listed` when TMDB lists the coming season's
   * episodes, `renewed` when it lists nothing yet
   */
  noDateYet: v.object({
    listed: v.array(NoDateYetItemSchema),
    renewed: v.array(NoDateYetItemSchema),
  }),
  /** Every show that has a ticket, by its first date */
  shows: v.array(CalendarShowSchema),
  /**
   * The page's head: "4 series this month · 26 no date yet", "Nothing this
   * month", or "Nothing yet" with no dates and nothing waiting
   */
  summary: v.string(),
  /** The last day covered: the end of the 12th month */
  to: DaySchema,
  /** YYYY-MM-DD (UTC), what `daysToGo` counts from */
  today: DaySchema,
});

export type Calendar = Readonly<v.InferOutput<typeof CalendarSchema>>;
