/**
 * Which years have a Stats page: four digits, 2000 (imports can backdate
 * watches) to next year (time zones ahead of the server's). Anything else is
 * a 404, so arbitrary values never become their own cache entry. Shared by
 * the page's year rule and the static 404 rewrite for other years
 * (`lib/routing/profileNotFound`, loaded by next.config.ts: no `@/` imports
 * here).
 */
export const FIRST_STATS_YEAR = 2000;

/**
 * Next year in UTC. Read at module scope (Cache Components rejects reading
 * the clock in a prerender), so it is fixed per server process, and per
 * build for the rewrite.
 */
export const nextUtcYear = (now: Date = new Date()): number =>
  now.getUTCFullYear() + 1;

const NEXT_YEAR = nextUtcYear();

/**
 * The page's and the card's one year rule: four digits from 2000 to next
 * year, else null (a 404).
 */
export function parseStatsYear(
  param: string,
  lastYear: number = NEXT_YEAR,
): number | null {
  if (!/^\d{4}$/.test(param)) {
    return null;
  }
  const year = Number(param);
  return hasStatsPage(year, lastYear) ? year : null;
}

export const hasStatsPage = (
  year: number,
  lastYear: number = NEXT_YEAR,
): boolean => year >= FIRST_STATS_YEAR && year <= lastYear;

/** A year in progress reads "2026 so far" (its card from December) */
export type YearState = 'finished' | 'current' | 'future';

export function yearState(year: number, now: Date): YearState {
  const current = now.getUTCFullYear();
  if (year < current) {
    return 'finished';
  }
  return year === current ? 'current' : 'future';
}

/** "2026 so far" for the year in progress, else the year */
export const yearLabel = (year: number, state: YearState) =>
  state === 'current' ? `${year} so far` : String(year);

/**
 * The newest year with a share card: the year in progress from 1 December
 * (UTC, as `yearState`), when members share their year, else the year
 * before. Self-contained: the pre-paint script embeds its source
 * (`applyHtmlHints`), so the Share placeholder follows the same rule.
 */
export function lastCardYear(now: Date): number {
  const year = now.getUTCFullYear();
  // 11: December
  return now.getUTCMonth() === 11 ? year : year - 1;
}

/** Whether `year` has a share card (and Share): see `lastCardYear` */
export const hasShareCard = (year: number, now: Date): boolean =>
  year <= lastCardYear(now);
