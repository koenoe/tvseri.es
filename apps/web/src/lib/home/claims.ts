/**
 * "No show twice on Home": the page's rows run top to bottom and each one
 * claims the shows it draws; a row below skips what is claimed (unless it is
 * `exempt`) and draws further down its own list to keep its count. The order lives in one place
 * (`rows.ts`); this is the fold it runs.
 */

/** The shows the rows above have drawn */
export type Claimed = ReadonlySet<number>;

export type RowRule<T> = Readonly<{
  /** The show a candidate puts on screen: skipped when claimed, claimed when drawn */
  idOf: (candidate: T) => number;
  limit?: number;
  /** Fewer than this: the row steps aside, drawing and claiming nothing */
  min?: number;
  /**
   * Never skips, still claims: your own state in your order (Continue
   * watching), or a list that is the same for everyone (Premieres)
   */
  exempt?: boolean;
  /**
   * The shows a row starts from (Because you watched X): claimed when the row draws, never a reason to skip
   */
  anchors?: ReadonlyArray<number>;
  /** Shows this viewer isn't offered (their library), left out before counting */
  leaveOut?: (id: number) => boolean;
}>;

export type Claim<D> = Readonly<{ claimed: Claimed; shown: D }>;

export function claimRow<T>(
  claimed: Claimed,
  candidates: ReadonlyArray<T>,
  {
    anchors = [],
    exempt = false,
    idOf,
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
    const id = idOf(candidate);
    const free = exempt || (!claimed.has(id) && !leaveOut?.(id));
    if (free && !taken.has(id)) {
      shown.push(candidate);
      taken.add(id);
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
 * failed state) and claims nothing.
 */
export function claimChain() {
  let claimed: Promise<Claimed> = Promise.resolve(new Set());
  return {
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
      // a row nobody draws (its own read had nothing) must not fail the request
      shown.catch(() => undefined);
      return shown;
    },
  };
}
