import type { YearState } from '@/lib/stats/statsYear';

/** "2026 so far" for the year in progress, else the year */
export const yearLabel = (year: number, state: YearState) =>
  state === 'current' ? `${year} so far` : String(year);

/**
 * The phone's pill row: the newest years that fit, then "More" (the full
 * list with counts and sparklines) whenever there is more than one year. The
 * page's year always has its pill (it replaces the last one), so the filled
 * pill is never hidden in the sheet.
 */
export function visiblePills(
  years: ReadonlyArray<number>,
  selected: number,
  max: number,
): Readonly<{ years: ReadonlyArray<number>; more: boolean }> {
  if (years.length <= max) {
    return { more: years.length > 1, years };
  }
  const head = years.slice(0, max);
  if (head.includes(selected) || !years.includes(selected)) {
    return { more: true, years: head };
  }
  return { more: true, years: [...head.slice(0, max - 1), selected] };
}

/** Pills beside "More" at 390 ("2026 so far" is the widest), and narrower */
const FIT = 3;
const FIT_NARROW = 2;

/**
 * The phone's pill row for both widths: the row that fits at 390, each pill
 * marked `wideOnly` when a narrower phone's row (`FIT_NARROW`) leaves it out.
 * That row is always the wide one less its `wideOnly` pill, never the page's
 * year, so one drawn row serves both and a container query hides the rest.
 */
export function pillRow(
  years: ReadonlyArray<number>,
  selected: number,
): Readonly<{
  more: boolean;
  pills: ReadonlyArray<Readonly<{ wideOnly: boolean; year: number }>>;
}> {
  const wide = visiblePills(years, selected, FIT);
  const narrow = visiblePills(years, selected, FIT_NARROW);
  return {
    more: wide.more,
    pills: wide.years.map((year) => ({
      wideOnly: !narrow.years.includes(year),
      year,
    })),
  };
}
