import type { ExpandLayout } from '@/components/ui/fold/ExpandButton';
import { FOLD_PILL_CLASS } from '@/components/ui/fold/foldPill';

/**
 * How many rows each lane lists before "Show all N" (`CappedRows`), so a
 * busy profile's two lanes stay comparable in length. Catching up draws one
 * show; the ledger lists three holes (`LEDGER_ROWS`). Coming up lists its four
 * nearest tickets.
 */
export const LANE_CAPS = {
  almostDone: 2,
  alsoWatching: 2,
  bothWatch: 4,
  catchingUp: 1,
  comingUp: 4,
  outNow: 2,
  paused: 3,
} as const;

/**
 * The foot of a capped lane: "Show all 22" / "Show fewer", the fold's
 * dashed pill, centred under the rows with 10px more air above it than the
 * rows have between them, so it reads as the lane's foot, not another row
 */
const SHOW_ALL_CLASS = `${FOLD_PILL_CLASS} mt-2.5 self-center`;

/** The same control for the button */
export const SHOW_ALL: ExpandLayout = { button: SHOW_ALL_CLASS, chevron: 15 };
