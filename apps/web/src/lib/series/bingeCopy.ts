import {
  formatAirDayMonth,
  formatAirWeekdayDate,
  spokenAirDate,
} from '@/lib/format/airDate';

/**
 * The binge day's words, one place for all of them: the tickets (every
 * member's), and Waiting to binge's in the Remote's B, the progress
 * line, the season header, the Library and the toast. Dates are air dates ("Fri
 * Dec 18", short "Dec 18").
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

/**
 * "Waiting to binge · all 10 out Fri Dec 18"; "Waiting to binge · all 10
 * out: date to come" with no date yet. Short (a phone's line, the season
 * header) the day alone, "Waiting to binge · Dec 18", or the name alone:
 * at 360px the line has 296px, and "21 of 25 watched" with the long form
 * (225px) or "· date to come" pushes the wait out
 */
export const waitingText = (binge: Binge, short = false): string => {
  if (!short) {
    return `Waiting to binge · ${waitingFacts(binge)}`;
  }
  return binge.date
    ? `Waiting to binge · ${dayOf(binge.date, true)}`
    : 'Waiting to binge';
};

/** "all 10 out Fri Dec 18", "all 10 out: date to come": what a wait waits for */
const waitingFacts = (binge: Binge): string =>
  binge.date
    ? `all ${binge.count} out ${formatAirWeekdayDate(binge.date)}`
    : `all ${binge.count} out: date to come`;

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
 * A Later row's held season: "Waiting to binge · all 8 out Mar 5, 2027"
 * (the year when it isn't this one; "all out …" without its size), and the
 * day alone on a phone ("Waiting to binge · Mar 5, 2027": the size would
 * clip at 360px)
 */
export const laterWaitingText = (
  count: number | null,
  date: string,
  now: number,
): Readonly<{ short: string; text: string }> => {
  const day = formatAirWeekdayDate(date, now);
  return {
    short: `Waiting to binge · ${day}`,
    text: `Waiting to binge · all ${count === null ? '' : `${count} `}out ${day}`,
  };
};

/** "Starts Jan 15": a held season still to premiere */
export const startsText = (date: string) => `Starts ${formatAirDayMonth(date)}`;

/**
 * A Library tile waiting to binge: "All 10 out Fri Dec 18", "All 10 out:
 * date to come"; "All out …" when the season's size isn't known. On a
 * narrower tile the day alone ("Fri Dec 18", "No date yet": "Date to come"
 * clips a 360px phone's 91px line): the widest
 * forms, "All 13 out Wed Dec 30" and "All 13 out: date to come", are 154
 * and 163px with the glyph. Screen readers hear the wait first.
 */
export function bingeTileWords({
  count,
  date,
}: Readonly<{ count?: number; date: string | null }>): Readonly<{
  narrow: Readonly<{ text: string; below: 155 | 165 }>;
  spoken: string;
  text: string;
}> {
  const all = count === undefined ? 'All out' : allOutLabel(count);
  if (!date) {
    return {
      narrow: { below: 165, text: 'No date yet' },
      spoken: `Waiting to binge: ${lowerAll(all)}, date to come`,
      text: `${all}: date to come`,
    };
  }
  return {
    narrow: { below: 155, text: formatAirWeekdayDate(date) },
    spoken: `Waiting to binge: ${lowerAll(all)} ${spokenAirDate(date)}`,
    text: `${all} ${formatAirWeekdayDate(date)}`,
  };
}

const lowerAll = (words: string) => words.replace(/^All/, 'all');

/** "Tulsa King: waiting to binge · all 10 out Fri Dec 18", the toast after B */
export const waitToast = (title: string, binge: Binge) =>
  `${title}: waiting to binge · ${waitingFacts(binge)}`;
