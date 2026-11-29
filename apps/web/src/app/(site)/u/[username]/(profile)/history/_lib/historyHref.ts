import type { WatchSource } from '@tvseri.es/schemas';

import type { MonthKey } from '@/lib/profile/diary';

/**
 * A History link: from a month down (`?month=`, Jump to) and only one
 * source's watches (`?from=`, Came from). Jump to keeps the source picked;
 * Came from's picks start at the newest.
 */
export function historyHref(
  basePath: string,
  {
    from,
    month,
  }: Readonly<{ from?: WatchSource | null; month?: MonthKey | null }>,
): string {
  const query = new URLSearchParams();
  if (month) {
    query.set('month', month);
  }
  if (from) {
    query.set('from', from);
  }
  const search = query.toString();
  return search ? `${basePath}?${search}` : basePath;
}
