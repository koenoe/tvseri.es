import type { Overview } from '@tvseri.es/schemas';

import { isDayZero } from '@/lib/profile/dayZero';
import type {
  LaneBlock,
  OwnerLane,
  VisitorLane,
} from '@/lib/profile/lanePlacement';
import { chartColumns, LEDGER_ROWS } from '@/lib/profile/ledgerLines';
import { LANE_CAPS } from '../blocks/laneCaps';

/*
 * How tall each block stands from 1280px, where a lane is 416px at every width:
 * in pixels as drawn, so the lanes are placed before the blocks are.
 */

/** The panel's padding, its head and the gap under it */
const FRAME = 78;
const SHOW_ALL = 64;

/** An empty block: its line under the head, two when the words don't fit in one */
const emptyHeight = (wraps: boolean) => FRAME + (wraps ? 48 : 24);

/** Rows up to the lane's cap, and its Show all when there are more */
function rowsHeight(
  rows: ReadonlyArray<number>,
  cap: number,
  gap: number,
): number {
  const shown = rows.slice(0, cap);
  const foot = rows.length > cap ? SHOW_ALL : 0;
  return (
    FRAME +
    shown.reduce((sum, row) => sum + row, 0) +
    gap * (shown.length - 1) +
    foot
  );
}

function block<Name extends string>(
  name: Name,
  empty: boolean,
  wraps: boolean,
  full: () => number,
): LaneBlock<Name> {
  return { empty, height: empty ? emptyHeight(wraps) : full(), name };
}

const PAUSED_QUESTION = 30;
const OUT_NOW_PADDING = 6;
const LATER_DIVIDER = 32;

/** The season chart's longer column, then up to three gaps */
function ledgerHeight({
  missingCount,
  seasonCount,
}: NonNullable<Overview['ledger']>): number {
  const seasons = chartColumns(seasonCount)[0]?.length ?? 0;
  const gaps = Math.min(missingCount, LEDGER_ROWS);
  const show = 76;
  return FRAME + show + (14 + 12 * seasons) + 10 + (48 * gaps + 8 * (gaps - 1));
}

/** A ledger the API's answer doesn't name yet: a typical one */
const UNKNOWN_LEDGER = { missingCount: LEDGER_ROWS, seasonCount: 10 };

export function ownerLaneBlocks(
  overview: Overview,
): ReadonlyArray<LaneBlock<OwnerLane>> {
  const { almostDone, catchingUp, comingUp, outNow, paused } = overview;
  const ledger =
    overview.ledger === undefined ? UNKNOWN_LEDGER : overview.ledger;
  const dayZero = isDayZero(overview);
  const later =
    (overview.heldLater?.length ?? 0) +
    (overview.waitingFor?.items.filter((item) => item.state === 'dated')
      .length ?? 0);
  // the divider rides with the first Later row under the tickets
  const laterRows = Array.from({ length: later }, (_, index) =>
    index === 0 && comingUp.length > 0 ? 92 + LATER_DIVIDER : 92,
  );
  const closest = almostDone.closest?.title.length ?? 0;
  const next = dayZero ? 0 : (comingUp[0]?.title.length ?? 0);
  return [
    block('almost-done', almostDone.items.length === 0, closest > 9, () =>
      rowsHeight(
        almostDone.items.map(() => 100),
        LANE_CAPS.almostDone,
        10,
      ),
    ),
    block('season-ledger', ledger === null, false, () =>
      ledgerHeight(ledger ?? UNKNOWN_LEDGER),
    ),
    block(
      'paused',
      paused.length === 0,
      !dayZero,
      () =>
        PAUSED_QUESTION +
        rowsHeight(
          paused.map(() => 136),
          LANE_CAPS.paused,
          10,
        ),
    ),
    block(
      'out-now',
      outNow.length === 0,
      next > 27,
      () =>
        OUT_NOW_PADDING +
        rowsHeight(
          // a full season has a line of its own under its facts
          outNow.map((item) => (item.kind === 'season-complete' ? 80 : 53)),
          LANE_CAPS.outNow,
          20,
        ),
    ),
    block('catching-up', catchingUp.length === 0, false, () =>
      rowsHeight(
        // the next season's date is a line of its own
        catchingUp.map((item) => (item.runway ? 168 : 136)),
        LANE_CAPS.catchingUp,
        14,
      ),
    ),
    block('coming-up', comingUp.length + later === 0, true, () =>
      rowsHeight(
        [...comingUp.map(() => 112), ...laterRows],
        LANE_CAPS.comingUp,
        12,
      ),
    ),
  ];
}

/** `also`, `both` and `split`: how many rows each block has */
export const visitorLaneBlocks = ({
  also,
  both,
  split,
  username,
}: Readonly<{
  also: number;
  both: number;
  split: number;
  username: string;
}>): ReadonlyArray<LaneBlock<VisitorLane>> => [
  block('you-both-watch', both === 0, false, () =>
    plainHeight(both, LANE_CAPS.bothWatch, 100),
  ),
  // the line names them
  block('also-watching', also === 0, username.length > 13, () =>
    plainHeight(also, LANE_CAPS.alsoWatching, 88),
  ),
  block('where-your-tastes-split', split === 0, false, () =>
    plainHeight(split, split, 112),
  ),
];

/** A visitor's lanes list their first rows and no Show all */
const plainHeight = (rows: number, cap: number, row: number) =>
  rowsHeight(Array(Math.min(rows, cap)).fill(row), cap, 10);
