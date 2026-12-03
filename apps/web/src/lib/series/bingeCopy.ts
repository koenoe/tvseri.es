import { formatAirDayMonth, formatAirWeekdayDate } from '@/lib/format/airDate';

/**
 * The binge day's words, one place for all of them: the tickets (every
 * member's), and waiting for the full season's in the Remote's B, the
 * progress line, the season header, the Library and the toast. Dates are air dates ("Fri Dec 18", short "Dec 18").
 */

type Binge = Readonly<{ count: number; date: string | null }>;

/** "Fri Dec 18", or "Dec 18" where the line is short (a phone, a header) */
const dayOf = (date: string, short: boolean) =>
  short ? formatAirDayMonth(date) : formatAirWeekdayDate(date);

/** "All 10 out": the label of the ticket of the day all of a season is out */
export const allOutLabel = (count: number) => `All ${count} out`;

/** "All 10 out today": the Up next tile of a season waited for, on its binge day */
export const allOutTodayText = (count: number) => `${allOutLabel(count)} today`;

/** "Weekly until Dec 29": a weekly season's ticket, the day all of it is out known */
export const weeklyUntilText = (date: string) =>
  `Weekly until ${formatAirDayMonth(date)}`;

/** "In 3 parts": a season that comes out in a few drops */
export const partsText = (parts: number) => `In ${parts} parts`;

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

/** B's reason before it is pressed */
export const waitOffer = (binge: Binge) =>
  allOutText(binge) ?? 'All out: no date yet · back when the last one airs';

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
