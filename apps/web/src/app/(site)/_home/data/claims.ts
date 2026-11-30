/**
 * "No show twice on Home": the page's rows run top to bottom and each one
 * claims the shows it draws; a row below skips what is claimed and draws
 * further down its own list to keep its count. The order lives in one place
 * (`rows.ts`); this is the fold it runs.
 */

/** The shows the rows above have drawn */
export type Claimed = ReadonlySet<number>;

export type RowRule<T> = Readonly<{
  /** The shows a candidate puts on screen: skipped when one is claimed, claimed when drawn */
  idsOf: (candidate: T) => ReadonlyArray<number>;
  /** How many it draws at most */
  limit?: number;
  /** Fewer than this: the row steps aside, drawing and claiming nothing */
  min?: number;
  /** Your own state in your order (Continue watching): never skips, still claims */
  exempt?: boolean;
  /**
   * The shows a row starts from (Because you watched X, Connected by's
   * start): claimed when the row draws, never a reason to skip
   */
  anchors?: ReadonlyArray<number>;
  /** Shows this viewer isn't offered (their library), left out before counting */
  leaveOut?: (id: number) => boolean;
}>;

export type Claim<D> = Readonly<{ claimed: Claimed; shown: D }>;

/** One row against the rows above it */
export function claimRow<T>(
  claimed: Claimed,
  candidates: ReadonlyArray<T>,
  {
    anchors = [],
    exempt = false,
    idsOf,
    leaveOut,
    limit = Number.POSITIVE_INFINITY,
    min = 1,
  }: RowRule<T>,
): Claim<ReadonlyArray<T>> {
  const taken = new Set<number>();
  const shown: T[] = [];
  for (const candidate of candidates) {
    if (shown.length >= limit) {
      break;
    }
    const ids = idsOf(candidate);
    // a candidate the row already drew (every show of it taken here) is a
    // repeat; one sharing a show with another (paths through one bridge) isn't
    const repeat = ids.length > 0 && ids.every((id) => taken.has(id));
    const free =
      exempt || ids.every((id) => !claimed.has(id) && !leaveOut?.(id));
    if (free && !repeat) {
      shown.push(candidate);
      for (const id of ids) {
        taken.add(id);
      }
    }
  }
  if (shown.length < min) {
    return { claimed, shown: [] };
  }
  return { claimed: new Set([...claimed, ...anchors, ...taken]), shown };
}

/**
 * Rows in page order, each a promise of its own: a row waits only for its
 * own read and the rows above it, so a slow read low on the page holds up
 * nothing above it. A row whose read fails rejects (its section shows its
 * failed state) and claims nothing. `above`: what rows before the chain
 * claim.
 */
export function claimChain(
  above: Promise<Claimed> = Promise.resolve(new Set()),
) {
  let claimed = above;
  return {
    /** What the rows so far claim: where a second chain can start */
    claimed: () => claimed,
    row<S, D>(
      source: Promise<S>,
      step: (source: S, claimed: Claimed) => Claim<D>,
    ): Promise<D> {
      const above = claimed;
      const result = Promise.all([above, source]).then(([soFar, read]) =>
        step(read, soFar),
      );
      claimed = result.then(
        (claim) => claim.claimed,
        () => above,
      );
      const shown = result.then((claim) => claim.shown);
      // a row nobody draws (If you liked on a toy day) must not fail the request
      shown.catch(() => undefined);
      return shown;
    },
  };
}
