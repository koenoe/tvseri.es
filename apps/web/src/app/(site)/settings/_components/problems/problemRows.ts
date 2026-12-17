import type { ProblemItem } from '@/lib/import/problems';
import type { Fix } from './fix';

/** Items shown one by one before the rest is summed up. */
const VISIBLE = 2;

export const rowsIn = (items: ReadonlyArray<ProblemItem>) =>
  items.reduce((sum, item) => sum + item.indexes.length, 0);

/** The items not fixed or skipped yet */
export const openItems = (
  items: ReadonlyArray<ProblemItem>,
  fixes: Readonly<Record<string, Fix>>,
) => items.filter((item) => !fixes[item.key]);

export const openRows = (
  items: ReadonlyArray<ProblemItem>,
  fixes: Readonly<Record<string, Fix>>,
) => rowsIn(openItems(items, fixes));

/**
 * A group's items one by one and the summed-up rest: all of them once shown
 * in full, or when only one would be left over.
 */
export const splitItems = (items: ReadonlyArray<ProblemItem>, all: boolean) =>
  all || items.length <= VISIBLE + 1
    ? { rest: [], shown: items }
    : { rest: items.slice(VISIBLE), shown: items.slice(0, VISIBLE) };
