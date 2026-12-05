import type { WatchingFilter } from '@tvseri.es/schemas';

export type WatchingChip = Readonly<{
  /** null: All of Watching */
  filter: WatchingFilter | null;
  count: number;
}>;

const FILTERS: ReadonlyArray<WatchingFilter> = ['waiting', 'snoozed'];

/**
 * Watching's filter row: All, then Waiting to binge and Snoozed, each only
 * above 0 (or on screen: it stays at 0, as the nav keeps its shelf); no row
 * at all when neither shows
 */
export function watchingChips(
  counts: Readonly<Record<WatchingFilter | 'all', number>>,
  active: WatchingFilter | null,
): ReadonlyArray<WatchingChip> {
  const shown = FILTERS.filter(
    (filter) => counts[filter] > 0 || filter === active,
  ).map((filter) => ({ count: counts[filter], filter }));
  return shown.length > 0
    ? [{ count: counts.all, filter: null }, ...shown]
    : [];
}
