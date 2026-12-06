import { WATCHING_FILTERS, type WatchingFilter } from '@tvseri.es/schemas';

export type WatchingStatusRow = Readonly<{
  /** null: All of Watching */
  filter: WatchingFilter | null;
  count: number;
}>;

/**
 * Watching's Status rows: All, then Waiting to binge and Snoozed, each only
 * above 0 (or picked: it stays at 0, as the nav keeps its shelf); none at
 * all, and no Status, when neither shows
 */
export function watchingStatus(
  counts: Readonly<Record<WatchingFilter | 'all', number>>,
  active: WatchingFilter | null,
): ReadonlyArray<WatchingStatusRow> {
  const shown = WATCHING_FILTERS.filter(
    (filter) => counts[filter] > 0 || filter === active,
  ).map((filter) => ({ count: counts[filter], filter }));
  return shown.length > 0
    ? [{ count: counts.all, filter: null }, ...shown]
    : [];
}
