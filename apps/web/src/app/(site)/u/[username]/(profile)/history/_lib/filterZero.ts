import type { WatchSource } from '@tvseri.es/schemas';
import { dayKeyIn } from '@tvseri.es/utils';

import { type MonthKey, monthTitle } from '@/lib/profile/diary';

type Month = Readonly<{ key: MonthKey; title: string }>;

const monthOf = (key: MonthKey): Month => ({ key, title: monthTitle(key) });

/**
 * Whether the diary opens on nothing from the picked source (HS States 5),
 * and where the nearest is: for a jump (`month`), the jumped month when
 * the first month loaded (`first`) isn't it; the next month with some is
 * that older one, the one the diary goes on to, else the nearest newer
 * one (`newer`, the API's first read says when). From the newest: only a
 * source with nothing at all. Null: nothing to say.
 */
export function filterZero({
  first,
  from,
  month,
  newer,
  timeZone = 'UTC',
}: Readonly<{
  first: MonthKey | null;
  from: WatchSource | null;
  month: MonthKey | null;
  newer: number | null | undefined;
  timeZone?: string;
}>): Readonly<{ month: Month | null; next: Month | null }> | null {
  if (!from) {
    return null;
  }
  if (!month) {
    return first ? null : { month: null, next: null };
  }
  // the month is loaded, or "Newer" has loaded months above it: the reader moved on
  if (first !== null && first >= month) {
    return null;
  }
  const next = first
    ? monthOf(first)
    : newer
      ? monthOf(dayKeyIn(newer, timeZone).slice(0, 7))
      : null;
  return { month: monthOf(month), next };
}
