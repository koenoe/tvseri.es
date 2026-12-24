import 'server-only';

import { isUnavailable } from '@/lib/cache/unavailable';
import { getSummary, type Loaded } from './loaders';

/** Every other year's longest streak, for "the longest yet" */
export async function getOtherStreaks(
  userId: string,
  year: number,
  years: ReadonlyArray<Readonly<{ year: number }>>,
): Promise<ReadonlyArray<Loaded<number>>> {
  const others = years.filter((item) => item.year !== year);
  const summaries = await Promise.all(
    others.map((item) => getSummary(userId, item.year)),
  );
  return summaries.map((summary) =>
    isUnavailable(summary) ? summary : summary.current.longestStreak,
  );
}
