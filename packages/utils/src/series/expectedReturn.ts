import type { ReturnEstimate } from '@tvseri.es/schemas';

type ReturnCandidate = Readonly<{
  /** `returnEstimate()`'s: the order sorts on its centre, so order and words agree */
  estimate: ReturnEstimate | null;
  favourite: boolean;
  finishedAt?: number;
}>;

const monthOf = (time: number) => new Date(time).toISOString().slice(0, 7);

/**
 * Renewed shows without a date, by when they are probably back. Shows due
 * this month or already overdue come first, the most recently due first: a
 * show just past its usual gap is the likeliest to get a date next, while one
 * years overdue has probably stalled. Then the upcoming ones, soonest first.
 * Within a month the viewer's favourites lead, then the most recently
 * finished. Shows without an estimate follow, most recently finished first.
 */
export const byExpectedReturn = <T extends ReturnCandidate>(
  items: ReadonlyArray<T>,
  now: number,
): T[] => {
  const thisMonth = monthOf(now);
  const finished = (a: T, b: T) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0);
  return [...items].sort((a, b) => {
    if (!a.estimate || !b.estimate) {
      if (a.estimate || b.estimate) return a.estimate ? -1 : 1;
      return finished(a, b);
    }
    const aDue = a.estimate.centre <= thisMonth;
    const bDue = b.estimate.centre <= thisMonth;
    if (aDue !== bDue) return aDue ? -1 : 1;
    if (a.estimate.centre !== b.estimate.centre) {
      // Due: latest first; upcoming: soonest first
      const direction = aDue ? -1 : 1;
      return direction * a.estimate.centre.localeCompare(b.estimate.centre);
    }
    if (a.favourite !== b.favourite) return a.favourite ? -1 : 1;
    return finished(a, b);
  });
};
