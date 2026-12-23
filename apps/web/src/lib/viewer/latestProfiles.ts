/** The profiles a hint is kept for: the latest ones looked at */
const KEPT = 20;

/** The other profiles' entries and this one, the latest last */
export const keepLatest = <Entry>(
  others: ReadonlyArray<Entry>,
  latest: Entry,
): ReadonlyArray<Entry> => [...others, latest].slice(-KEPT);
