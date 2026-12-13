/** Show more adds this many tiles */
export const PAGE_SIZE = 12;

/**
 * The picked services' catalogues as one grid: one from each in turn, so
 * every service shows from the first row, each series once (where it came
 * first).
 */
export function mergeLists<T extends Readonly<{ id: number }>>(
  lists: ReadonlyArray<ReadonlyArray<T>>,
): ReadonlyArray<T> {
  const seen = new Set<number>();
  const out: T[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let index = 0; index < longest; index += 1) {
    for (const list of lists) {
      const item = list[index];
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        out.push(item);
      }
    }
  }
  return out;
}

/** One page of the grid, and the page after it while any are left */
export function pageOf<T>(
  all: ReadonlyArray<T>,
  page: number,
): Readonly<{ items: ReadonlyArray<T>; nextPage: number | null }> {
  const start = (page - 1) * PAGE_SIZE;
  const items = all.slice(start, start + PAGE_SIZE);
  return {
    items,
    nextPage: start + PAGE_SIZE < all.length ? page + 1 : null,
  };
}
