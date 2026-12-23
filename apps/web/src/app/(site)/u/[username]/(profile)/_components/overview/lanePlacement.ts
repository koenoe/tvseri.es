import { LEDGER_ROWS } from '@/lib/profile/ledgerLines';
import { LANE_CAPS } from '../blocks/laneCaps';

/** The owner's blocks in reading order: the stack's order below 1280px */
export const LANE_ORDER = [
  'almost-done',
  'season-ledger',
  'paused',
  'out-now',
  'catching-up',
  'coming-up',
] as const;
export type LaneName = (typeof LANE_ORDER)[number];

/** How many rows each block has to show (the ledger's: series with a gap) */
export type LaneRows = Readonly<Record<LaneName, number>>;

type Measure = Readonly<{
  cap: number;
  extra?: number;
  gap: number;
  row: number;
}>;

/** Pixels, as drawn from 1280px: a row, between two, and what else the body holds */
const MEASURE: Readonly<Record<LaneName, Measure>> = {
  'almost-done': { cap: LANE_CAPS.almostDone, gap: 10, row: 100 },
  'catching-up': { cap: LANE_CAPS.catchingUp, gap: 14, row: 168 },
  'coming-up': { cap: LANE_CAPS.comingUp, gap: 12, row: 112 },
  'out-now': { cap: LANE_CAPS.outNow, extra: 6, gap: 20, row: 53 },
  paused: { cap: LANE_CAPS.paused, extra: 30, gap: 10, row: 136 },
  // one series at a time: its line and chart, then its gaps
  'season-ledger': { cap: 1, extra: 202, gap: 0, row: 48 * LEDGER_ROWS + 16 },
};

/** The panel's padding and head */
const FRAME = 78;
/** One line under the head (`EmptyState`'s `line`) */
const EMPTY = 102;
const SHOW_ALL = 64;
/** Between two blocks of a lane (`laneLayout`) */
const GAP = 20;

/** About how tall a block stands with this many rows */
export function laneHeight(name: LaneName, rows: number): number {
  if (rows === 0) {
    return EMPTY;
  }
  const { cap, extra = 0, gap, row } = MEASURE[name];
  const shown = Math.min(rows, cap);
  // the ledger steps through its series with "Next", it has no Show all
  const foot = rows > cap && name !== 'season-ledger' ? SHOW_ALL : 0;
  return FRAME + extra + shown * row + (shown - 1) * gap + foot;
}

/** A lane's length: its blocks and the gaps between them */
export const laneLength = (heights: ReadonlyArray<number>): number =>
  heights.reduce((sum, height) => sum + height, 0) +
  GAP * Math.max(0, heights.length - 1);

export type LanePlacement = Readonly<{
  /** How many of the six, in order, belong to the first lane */
  cut: number;
  /** The empty blocks that close each lane instead of standing in their place */
  ends: readonly [ReadonlyArray<LaneName>, ReadonlyArray<LaneName>];
}>;

/** The placeholder's, and a profile's whose reads failed: three and three */
export const BUSY_PLACEMENT: LanePlacement = { cut: 3, ends: [[], []] };

/**
 * Where the six stand from 1280px. The blocks with something in them keep their
 * order, cut into two lanes; the empty ones go under them, wherever they make
 * the two end nearest each other. Three and three left half the page blank
 * beside three empty blocks.
 */
export function placeLanes(rows: LaneRows): LanePlacement {
  const heightOf = (name: LaneName) => laneHeight(name, rows[name]);
  const empty = LANE_ORDER.filter((name) => rows[name] === 0);
  let best = BUSY_PLACEMENT;
  let least = Number.POSITIVE_INFINITY;
  // from the last: of two equal answers, the first lane holds what there is to see
  for (let cut = LANE_ORDER.length; cut >= 0; cut--) {
    for (let first = 0; first <= empty.length; first++) {
      const ends = [empty.slice(0, first), empty.slice(first)] as const;
      const [left, right] = lanesOf({ cut, ends }, rows).map((names) =>
        laneLength(names.map(heightOf)),
      ) as [number, number];
      const apart = Math.abs(left - right);
      if (apart < least) {
        best = { cut, ends };
        least = apart;
      }
    }
  }
  return best;
}

/** What each lane shows from 1280px, top to bottom */
export function lanesOf(
  { cut, ends }: LanePlacement,
  rows: LaneRows,
): readonly [ReadonlyArray<LaneName>, ReadonlyArray<LaneName>] {
  const full = (name: LaneName) => rows[name] > 0;
  return [
    [...LANE_ORDER.slice(0, cut).filter(full), ...ends[0]],
    [...LANE_ORDER.slice(cut).filter(full), ...ends[1]],
  ];
}
