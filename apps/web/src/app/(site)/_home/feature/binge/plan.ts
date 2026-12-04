import { plural } from '@tvseri.es/utils';
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  differenceInMonths,
  getYear,
  isWeekend,
  parseISO,
  startOfMonth,
} from 'date-fns';

import {
  dayMonth,
  LONG_DAY_MONTH_YEAR_PATTERN,
  WEEKDAY_PATTERN,
  yearSuffix,
} from '@/lib/format/date';
import { formatLocalDate } from '@/lib/format/datePattern';

/**
 * The Binge calculator's plan: from tonight, `perNight` episodes on every
 * viewing night until the show is done, and when each season is done on
 * the way (the season ladder). Pure: "today" is injected.
 */

export type NightsMode = 'every' | 'weeknights' | 'weekends';

export const PER_NIGHT_OPTIONS = [1, 2, 3, 4] as const;
export type PerNight = (typeof PER_NIGHT_OPTIONS)[number];

export const NIGHTS_OPTIONS: ReadonlyArray<
  Readonly<{
    label: string;
    mode: NightsMode;
    /** in the hero's line: "1h 39m a night · weekends · 47 nights" */
    words: string;
  }>
> = [
  { label: 'Every night', mode: 'every', words: 'every night' },
  { label: 'Weeknights', mode: 'weeknights', words: 'weeknights' },
  { label: 'Weekends', mode: 'weekends', words: 'weekends' },
];

/** "1 ep", "2 eps" (the Each night switch) */
export const perNightLabel = (count: number) => plural(count, 'ep');

/** Up to this many seasons the ladder has a row each; past it, they group */
const ROW_PER_SEASON = 10;
/** Past ten seasons: S1 alone, then fives (S2–5, S6–10, …) */
const GROUP = 5;

export type LadderRow = Readonly<{
  /** "Jan 16"; a group's month, "Jul ’27" */
  date: string;
  /** where its bar starts and ends on the axis, 0 (tonight) to 1 (the last night) */
  from: number;
  /** "S3", "S6–10" */
  label: string;
  /** the finale's row */
  last: boolean;
  /** for screen readers: "Season 3 done January 16, 2027" */
  text: string;
  to: number;
}>;

/** A month line on the axis; `narrow`: also on the narrower axis below xl */
export type AxisTick = Readonly<{ at: number; label: string; narrow: boolean }>;

export type BingePlan = Readonly<{
  /** "Mon Nov 23" (", 2027" when it isn't this year) */
  finish: string;
  /** the last night as `YYYY-MM-DD`: which way the date rolls */
  finishDay: string;
  /** "1 year 3 months from tonight" for a plan of a year or more */
  fromTonight: string | null;
  /** past ten seasons the rows are groups */
  grouped: boolean;
  /** the night half the episodes are watched, on a grouped ladder */
  halfway: Readonly<{ at: number; label: string; text: string }> | null;
  nights: number;
  rows: ReadonlyArray<LadderRow>;
  ticks: ReadonlyArray<AxisTick>;
}>;

export type PlanInput = Readonly<{
  mode: NightsMode;
  perNight: number;
  /** episodes per season, in order */
  seasons: ReadonlyArray<number>;
  /** `YYYY-MM-DD`, the viewer's today */
  today: string;
}>;

const isViewingNight = (day: Date, mode: NightsMode) =>
  mode === 'every' || (mode === 'weekends' ? isWeekend(day) : !isWeekend(day));

/**
 * Night after night from tonight (tonight counts when it is a viewing
 * night): the night (days from tonight) each season starts and ends on,
 * and the one half the episodes are watched on
 */
function schedule(input: PlanInput) {
  const count = input.seasons.length;
  const starts: number[] = [];
  const ends: number[] = [];
  let total = 0;
  for (const episodes of input.seasons) {
    starts.push(total);
    total += episodes;
    ends.push(total);
  }
  const half = Math.max(1, Math.floor(total / 2));
  const first: number[] = [];
  const last: number[] = [];
  let watched = 0;
  let nights = 0;
  let halfway = 0;
  let lastNight = 0;
  const start = parseISO(input.today);
  for (let offset = 0; watched < total; offset++) {
    if (!isViewingNight(addDays(start, offset), input.mode)) {
      continue;
    }
    const before = watched;
    watched = Math.min(total, watched + input.perNight);
    // a season starts the night its first episode is watched, ends the
    // night its last one is (a season with none, with the one before it)
    while (first.length < count && (starts[first.length] ?? 0) < watched) {
      first.push(offset);
    }
    while (last.length < count && (ends[last.length] ?? 0) <= watched) {
      last.push(offset);
    }
    if (before < half && watched >= half) {
      halfway = offset;
    }
    nights += 1;
    lastNight = offset;
  }
  const spans = last.map((end, index) => ({
    first: Math.min(first[index] ?? end, end),
    last: end,
  }));
  return { halfway, lastNight, nights, spans };
}

/** The ladder's rows as seasons: one each up to ten, else S1 and fives */
function seasonGroups(count: number): ReadonlyArray<readonly [number, number]> {
  if (count <= ROW_PER_SEASON) {
    return Array.from({ length: count }, (_, index) => [index, index] as const);
  }
  const groups: Array<readonly [number, number]> = [[0, 0]];
  for (let from = 1; from < count; ) {
    // aligned to fives: S2–5, then S6–10
    const to = Math.min(count, (Math.floor(from / GROUP) + 1) * GROUP) - 1;
    groups.push([from, to]);
    from = to + 1;
  }
  return groups;
}

/** How many rows a ladder of this many seasons has (its placeholder draws as many) */
export const ladderRowCount = (seasons: number) => seasonGroups(seasons).length;

/** Past ten seasons the ladder's rows are groups */
export const isGrouped = (seasons: number) => seasons > ROW_PER_SEASON;

const dayLabel = (day: Date, thisYear: number) =>
  `${formatLocalDate(day, WEEKDAY_PATTERN)}${getYear(day) === thisYear ? '' : yearSuffix(getYear(day))}`;

/** "Dec 6" */
const monthDay = (day: Date) =>
  dayMonth({ day: day.getDate(), month: day.getMonth() });

/** "Mar ’27" */
const monthShortYear = (day: Date) =>
  `${formatLocalDate(day, 'MMM')} ’${String(getYear(day)).slice(-2)}`;

/** "December 6, 2026" */
const longDay = (day: Date) =>
  formatLocalDate(day, LONG_DAY_MONTH_YEAR_PATTERN);

/** "1 year 3 months from tonight", for a plan of a year or more */
function fromTonightOf(start: Date, end: Date): string | null {
  const months = differenceInMonths(end, start);
  if (months < 12) {
    return null;
  }
  const years = plural(Math.floor(months / 12), 'year');
  const rest = months % 12;
  return rest > 0
    ? `${years} ${plural(rest, 'month')} from tonight`
    : `${years} from tonight`;
}

type TickCandidate = Readonly<{ at: number; label: string; rank: number }>;

/**
 * The axis' length in px, as wide as it is drawn: from xl (the page's full
 * column) and on a 390px phone, the narrower count everywhere below xl
 */
const WIDE_AXIS = 420;
const NARROW_AXIS = 152;

/** "Tonight" at the axis' start, an 11px label's letter, and the air between labels */
const TONIGHT_PX = 40;
const LETTER_PX = 6.5;
const LABEL_GAP = 4;
/** Month lines closer than this read as a fence */
const LINE_GAP = 48;

/**
 * The ticks that fit an axis this long, the most important first (a year
 * before a July): each label clear of Tonight's, inside the axis' end and
 * apart from the others
 */
function thin(
  candidates: ReadonlyArray<TickCandidate>,
  axis: number,
): ReadonlyArray<TickCandidate> {
  const half = (tick: TickCandidate) => (tick.label.length * LETTER_PX) / 2;
  const kept: TickCandidate[] = [];
  const ranked = [...candidates].sort((a, b) => a.rank - b.rank || a.at - b.at);
  for (const tick of ranked) {
    const x = tick.at * axis;
    const fits =
      x - half(tick) >= TONIGHT_PX + LABEL_GAP && x + half(tick) <= axis;
    const clear = kept.every(
      (other) =>
        Math.abs(other.at * axis - x) >=
        Math.max(LINE_GAP, half(other) + half(tick) + 3 * LABEL_GAP),
    );
    if (fits && clear) {
      kept.push(tick);
    }
  }
  return kept.sort((a, b) => a.at - b.at);
}

/**
 * The axis' month lines: each month's first, or on a plan of a year or
 * more each year's (named by its year) and July's
 */
function axisTicks(
  start: Date,
  days: number,
  long: boolean,
): ReadonlyArray<AxisTick> {
  const candidates: TickCandidate[] = [];
  for (
    let month = addMonths(startOfMonth(start), 1);
    differenceInCalendarDays(month, start) < days;
    month = addMonths(month, 1)
  ) {
    const at = differenceInCalendarDays(month, start) / days;
    const index = month.getMonth();
    if (!long) {
      candidates.push({ at, label: formatLocalDate(month, 'MMM'), rank: 0 });
    } else if (index === 0) {
      candidates.push({ at, label: String(getYear(month)), rank: 0 });
    } else if (index === 6) {
      candidates.push({ at, label: 'Jul', rank: 1 });
    }
  }
  const wide = thin(candidates, WIDE_AXIS);
  const narrow = new Set(thin(wide, NARROW_AXIS));
  return wide.map((tick) => ({
    at: tick.at,
    label: tick.label,
    narrow: narrow.has(tick),
  }));
}

export function planBinge(input: PlanInput): BingePlan {
  const start = parseISO(input.today);
  const { halfway, lastNight, nights, spans } = schedule(input);
  const thisYear = getYear(start);
  const end = addDays(start, lastNight);
  // the axis runs from tonight to the end of the last night
  const days = lastNight + 1;
  const groups = seasonGroups(spans.length);
  const grouped = isGrouped(spans.length);
  const rows = groups.map(([from, to], index): LadderRow => {
    const last = index === groups.length - 1;
    const done = addDays(start, spans[to]?.last ?? 0);
    const one = from === to;
    const label = one ? `S${from + 1}` : `S${from + 1}–${to + 1}`;
    // a group spans months: its month is the honest precision, but the
    // finale keeps the hero's day
    const exact = one || last;
    const who = one ? `Season ${from + 1}` : `Seasons ${from + 1} to ${to + 1}`;
    return {
      date: exact ? monthDay(done) : monthShortYear(done),
      from: (spans[from]?.first ?? 0) / days,
      label,
      last,
      text: exact
        ? `${who} done ${longDay(done)}`
        : `${who} done by ${formatLocalDate(done, 'MMMM yyyy')}`,
      to: ((spans[to]?.last ?? 0) + 1) / days,
    };
  });
  const fromTonight = fromTonightOf(start, end);
  const halfDay = addDays(start, halfway);
  return {
    finish: dayLabel(end, thisYear),
    finishDay: formatLocalDate(end, 'yyyy-MM-dd'),
    fromTonight,
    grouped,
    halfway: grouped
      ? {
          at: halfway / days,
          label: `Halfway · ${monthDay(halfDay)}`,
          text: `Halfway on ${longDay(halfDay)}`,
        }
      : null,
    nights,
    rows,
    ticks: axisTicks(start, days, fromTonight !== null),
  };
}

/**
 * Where a pace would land, under its option: the day within three months
 * ("Nov 23"), the month past them ("Mar ’27")
 */
export function landingLabel(input: PlanInput): string {
  const start = parseISO(input.today);
  const end = addDays(start, schedule(input).lastNight);
  return end < addMonths(start, 3) ? monthDay(end) : monthShortYear(end);
}
