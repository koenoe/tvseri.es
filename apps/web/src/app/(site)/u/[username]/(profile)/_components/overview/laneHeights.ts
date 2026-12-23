import type { Overview } from '@tvseri.es/schemas';

import { isDayZero } from '@/lib/profile/dayZero';
import type {
  LaneBlock,
  OwnerLane,
  VisitorLane,
} from '@/lib/profile/lanePlacement';
import { chartColumns, LEDGER_ROWS } from '@/lib/profile/ledgerLines';
import { LANE_CAPS } from '../blocks/laneCaps';
import { type LaneWords, OWNER_WORDS, visitorWords } from './laneWords';

/*
 * How tall each block stands from 1280px, where a lane is 416px at every width:
 * in pixels as drawn, so the lanes are placed before the blocks are.
 */

/** The panel's padding, its head and the gap under it */
const FRAME = 78;
const SHOW_ALL = 64;

/** A line of an empty block's words */
export const EMPTY_LINE = 24;

/**
 * What a row is, where that decides its height. `typical`: as the block's
 * placeholder draws it (`BLOCKS`).
 */
export type LaneRow =
  | 'typical'
  /** Out now's full season: its episodes are a line of their own */
  | 'season'
  /** Catching up without the next season's date, a line of its own */
  | 'no-next'
  /** Coming up's rows past the 30 days, the first under the tickets' divider */
  | 'later'
  | 'first-later';

export const LANE_ROW_HEIGHTS: Readonly<
  Record<Exclude<LaneRow, 'typical'>, number>
> = { 'first-later': 124, later: 92, 'no-next': 136, season: 80 };

export type LaneName = OwnerLane | VisitorLane;

const BLOCKS: Readonly<
  Record<
    LaneName,
    Readonly<{
      /** What stands above or around the rows */
      extra?: number;
      gap: number;
      /** A typical row */
      row: number;
    }>
  >
> = {
  'almost-done': { gap: 10, row: 100 },
  'also-watching': { gap: 10, row: 88 },
  'catching-up': { gap: 14, row: 168 },
  'coming-up': { gap: 12, row: 112 },
  'out-now': { extra: 6, gap: 20, row: 53 },
  paused: { extra: 30, gap: 10, row: 136 },
  // the show, and the chart's and the gaps' own space
  'season-ledger': { extra: 100, gap: 8, row: 48 },
  'where-your-tastes-split': { gap: 10, row: 112 },
  'you-both-watch': { gap: 10, row: 100 },
};

/** A season in the ledger's chart */
export const SEASON_LINE = 12;

/** What a block draws: enough for its height, and for its placeholder next time (`laneGhostRules`) */
export type DrawnBlock<Name extends LaneName = LaneName> = LaneBlock<Name> &
  Readonly<{
    /** An empty block's lines: two when its words don't fit in one */
    lines: 1 | 2;
    /** More rows than the lane's cap: its Show all */
    more: boolean;
    /** The rows on show, up to the lane's cap */
    rows: ReadonlyArray<LaneRow>;
    /** The ledger's season chart: the seasons of its longer column */
    seasons: number;
    /** What it says when it's empty */
    words: LaneWords;
  }>;

function drawn<Name extends LaneName>(
  name: Name,
  {
    cap,
    rows,
    seasons = 0,
    words,
    wraps,
  }: Readonly<{
    cap: number;
    /** All of them; none: an empty block */
    rows: ReadonlyArray<LaneRow>;
    seasons?: number;
    words: LaneWords;
    /** The empty block's words don't fit in one line */
    wraps: boolean;
  }>,
): DrawnBlock<Name> {
  const shown = rows.slice(0, cap);
  const block = {
    empty: rows.length === 0,
    lines: wraps ? 2 : 1,
    more: rows.length > cap,
    name,
    rows: shown,
    seasons,
    words,
  } as const;
  return { ...block, height: laneHeight(block) };
}

/** How tall a block that draws this stands */
export function laneHeight({
  empty,
  lines,
  more,
  name,
  rows,
  seasons,
}: Omit<DrawnBlock, 'height' | 'words'>): number {
  if (empty) {
    return FRAME + lines * EMPTY_LINE;
  }
  const { extra = 0, gap, row } = BLOCKS[name];
  const tall = (kind: LaneRow) =>
    kind === 'typical' ? row : LANE_ROW_HEIGHTS[kind];
  return (
    FRAME +
    extra +
    seasons * SEASON_LINE +
    rows.reduce((sum, kind) => sum + tall(kind), 0) +
    gap * (rows.length - 1) +
    (more ? SHOW_ALL : 0)
  );
}

const typical = (count: number): ReadonlyArray<LaneRow> =>
  Array.from({ length: count }, () => 'typical');

/** A ledger the API's answer doesn't name yet: a typical one */
const UNKNOWN_LEDGER = { missingCount: LEDGER_ROWS, seasonCount: 10 };

export function ownerLaneBlocks(
  overview: Overview,
): ReadonlyArray<DrawnBlock<OwnerLane>> {
  const { almostDone, catchingUp, comingUp, outNow, paused } = overview;
  const ledger =
    overview.ledger === undefined ? UNKNOWN_LEDGER : overview.ledger;
  const dayZero = isDayZero(overview);
  const later =
    (overview.heldLater?.length ?? 0) +
    (overview.waitingFor?.items.filter((item) => item.state === 'dated')
      .length ?? 0);
  // the divider rides with the first Later row under the tickets
  const laterRows = Array.from(
    { length: later },
    (_, index): LaneRow =>
      index === 0 && comingUp.length > 0 ? 'first-later' : 'later',
  );
  const closest = almostDone.closest?.title.length ?? 0;
  const next = dayZero ? 0 : (comingUp[0]?.title.length ?? 0);
  return [
    drawn('almost-done', {
      cap: LANE_CAPS.almostDone,
      rows: typical(almostDone.items.length),
      words: OWNER_WORDS['almost-done'](overview),
      wraps: closest > 9,
    }),
    drawn('season-ledger', {
      cap: LEDGER_ROWS,
      // its gaps past the three are a link on the card, not a Show all
      rows: typical(Math.min(ledger?.missingCount ?? 0, LEDGER_ROWS)),
      seasons: chartColumns(ledger?.seasonCount ?? 0)[0]?.length,
      words: OWNER_WORDS['season-ledger'](overview),
      wraps: false,
    }),
    drawn('paused', {
      cap: LANE_CAPS.paused,
      rows: typical(paused.length),
      words: OWNER_WORDS.paused(overview),
      wraps: !dayZero,
    }),
    drawn('out-now', {
      cap: LANE_CAPS.outNow,
      rows: outNow.map((item) =>
        item.kind === 'season-complete' ? 'season' : 'typical',
      ),
      words: OWNER_WORDS['out-now'](overview),
      wraps: next > 27,
    }),
    drawn('catching-up', {
      cap: LANE_CAPS.catchingUp,
      rows: catchingUp.map((item) => (item.runway ? 'typical' : 'no-next')),
      words: OWNER_WORDS['catching-up'](overview),
      wraps: false,
    }),
    drawn('coming-up', {
      cap: LANE_CAPS.comingUp,
      rows: [...typical(comingUp.length), ...laterRows],
      words: OWNER_WORDS['coming-up'](overview),
      wraps: true,
    }),
  ];
}

/** `also`, `both` and `split`: how many rows each block has. They have no Show all */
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
}>): ReadonlyArray<DrawnBlock<VisitorLane>> => {
  const words = visitorWords(username);
  return [
    drawn('you-both-watch', {
      cap: LANE_CAPS.bothWatch,
      rows: typical(Math.min(both, LANE_CAPS.bothWatch)),
      words: words['you-both-watch'],
      wraps: false,
    }),
    drawn('also-watching', {
      cap: LANE_CAPS.alsoWatching,
      rows: typical(Math.min(also, LANE_CAPS.alsoWatching)),
      words: words['also-watching'],
      // the line names them
      wraps: username.length > 13,
    }),
    drawn('where-your-tastes-split', {
      cap: split,
      rows: typical(split),
      words: words['where-your-tastes-split'],
      wraps: false,
    }),
  ];
};
