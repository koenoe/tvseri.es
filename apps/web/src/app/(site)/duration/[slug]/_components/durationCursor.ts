import { parseDiscoverPage } from '@tvseri.es/schemas';

/**
 * The grid's cursor for the API's next page: none past page 500, the last
 * one the API serves (its lists are read from TMDB discover, capped there),
 * so the grid never asks for a page that always fails
 */
export const durationCursor = (nextPage: number | null): string | null =>
  nextPage !== null && parseDiscoverPage(String(nextPage)) === nextPage
    ? String(nextPage)
    : null;

/** A cursor the grid may send back: 2 to 500 (page 1 comes with the route), else null */
export function durationPageOf(cursor: string): number | null {
  const page = parseDiscoverPage(cursor);
  return page !== null && page > 1 && String(page) === cursor ? page : null;
}
