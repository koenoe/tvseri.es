import { formatAirDayMonth, formatAirWeekdayDate } from '@/lib/format/airDate';

/**
 * Wait for the full season's words, one place for all of them: the
 * Remote's B, the progress line, the season header, the tickets, the
 * Library and the toast. Dates are air dates ("Fri Dec 18", short "Dec 18").
 */

type Binge = Readonly<{ count: number; date: string | null }>;

/** "Fri Dec 18", or "Dec 18" where the line is short (a phone, a header) */
const dayOf = (date: string, short: boolean) =>
  short ? formatAirDayMonth(date) : formatAirWeekdayDate(date);

/** "All 10 out": a waiting ticket's label */
export const allOutLabel = (count: number) => `All ${count} out`;

/** "All 10 out Fri Dec 18"; null while the day isn't dated */
export const allOutText = (binge: Binge, short = false): string | null =>
  binge.date ? `${allOutLabel(binge.count)} ${dayOf(binge.date, short)}` : null;

/** "Waiting for all 10 · Fri Dec 18"; "Waiting for all 10" with no date yet */
export const waitingText = (binge: Binge, short = false): string =>
  binge.date
    ? `Waiting for all ${binge.count} · ${dayOf(binge.date, short)}`
    : `Waiting for all ${binge.count}`;

/** "Moved from Dec 18" */
export const movedFromText = (day: string) =>
  `Moved from ${formatAirDayMonth(day)}`;

/**
 * When the show is back, for the latched B: "Back in Up next Fri Dec 18",
 * "Back Fri Dec 25 · moved from Dec 18", "Back in Up next when the last
 * one airs"
 */
export function backText(binge: Binge, moved: string | undefined): string {
  if (!binge.date) {
    return 'Back in Up next when the last one airs';
  }
  const day = formatAirWeekdayDate(binge.date);
  return moved
    ? `Back ${day} · moved from ${formatAirDayMonth(moved)}`
    : `Back in Up next ${day}`;
}

/** A season whose last episode isn't dated yet */
export const NO_END_DATE = 'All out: no date yet';

/** B's reason before it is pressed */
export const waitOffer = (binge: Binge) =>
  allOutText(binge) ?? `${NO_END_DATE} · back when the last one airs`;

/**
 * A Later row's held season: "Waiting · all 8 out Mar 5, 2027" (the year
 * when it isn't this one); "Waiting · all out …" without its size
 */
export const laterWaitingText = (
  count: number | null,
  date: string,
  now: number,
) =>
  `Waiting · all ${count === null ? '' : `${count} `}out ${formatAirWeekdayDate(date, now)}`;

/** "Starts Jan 15": a held season still to premiere */
export const startsText = (date: string) => `Starts ${formatAirDayMonth(date)}`;

/** The Library tile: "Waiting · Dec 18", "Waiting" with no date yet */
export const libraryWaiting = (date: string | null) =>
  date ? `Waiting · ${formatAirDayMonth(date)}` : 'Waiting';

/** "Tulsa King waits for all 10 · Back Fri Dec 18", the toast after B */
export const waitToast = (title: string, binge: Binge) =>
  `${title} waits for all ${binge.count} · ${
    binge.date
      ? `Back ${formatAirWeekdayDate(binge.date)}`
      : 'Back when the last one airs'
  }`;
