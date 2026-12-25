/*
 * Where each block of a profile's overview stands: what has something in it
 * first, in the page's order, the empty ones under it. In one stack, and in two
 * lanes on the web from 1280px and in the app open wide. The app ports it
 * (Core's `ProfileLanes`, held to it by `contract/rules/profile-lanes`), with
 * heights it measures.
 */

/** Between two blocks of a lane, on the page and in these sums */
export const GAP = 20;

/** A block as the lanes see it: how tall it stands in a lane, and whether it has something in it */
export type LaneBlock<Name extends string> = Readonly<{
  empty: boolean;
  height: number;
  name: Name;
}>;

export type Lanes<Name extends string> = readonly [
  ReadonlyArray<Name>,
  ReadonlyArray<Name>,
];

/** The blocks in one stack: an empty one never stands above one with something in it */
export function stackOf<Name extends string>(
  blocks: ReadonlyArray<LaneBlock<Name>>,
): ReadonlyArray<Name> {
  const full = blocks.filter((block) => !block.empty);
  const empty = blocks.filter((block) => block.empty);
  return [...full, ...empty].map((block) => block.name);
}

/** How far apart two lanes end */
export function laneGap<Name extends string>(
  lanes: Lanes<Name>,
  blocks: ReadonlyArray<LaneBlock<Name>>,
): number {
  const [left, right] = laneEnds(lanes, blocks);
  return Math.abs(left - right);
}

/** Where each lane ends, a gap under its last block */
export function laneEnds<Name extends string>(
  [left, right]: Lanes<Name>,
  blocks: ReadonlyArray<LaneBlock<Name>>,
): readonly [number, number] {
  const heights = new Map(blocks.map((block) => [block.name, block.height]));
  const end = (names: ReadonlyArray<Name>) =>
    names.reduce((sum, name) => sum + (heights.get(name) ?? 0) + GAP, 0);
  return [end(left), end(right)];
}

/** The first of the options whose two lanes end nearest each other */
function evenest<Option, Name extends string>(
  options: readonly [Option, ...Option[]],
  lanesOf: (option: Option) => Lanes<Name>,
  blocks: ReadonlyArray<LaneBlock<Name>>,
): Option {
  const gapOf = (option: Option) => laneGap(lanesOf(option), blocks);
  return options.reduce((best, option) =>
    gapOf(option) < gapOf(best) ? option : best,
  );
}

/** The owner's blocks in the page's order */
export const OWNER_LANES = [
  'almost-done',
  'season-ledger',
  'paused',
  'out-now',
  'catching-up',
  'coming-up',
] as const;
export type OwnerLane = (typeof OWNER_LANES)[number];

export type OwnerPlacement = Readonly<{
  /** How many of the six, in order, belong to the first lane */
  cut: number;
  /** The empty blocks that close each lane instead of standing in their place */
  ends: Lanes<OwnerLane>;
}>;

/** The placeholder's, and a profile's whose read failed: three and three */
export const OWNER_BUSY: OwnerPlacement = { cut: 3, ends: [[], []] };

/** What each lane shows from 1280px, top to bottom */
export function ownerLanesOf(
  { cut, ends }: OwnerPlacement,
  blocks: ReadonlyArray<LaneBlock<OwnerLane>>,
): Lanes<OwnerLane> {
  const empty = new Set(blocks.flatMap((b) => (b.empty ? [b.name] : [])));
  const full = (name: OwnerLane) => !empty.has(name);
  return [
    [...OWNER_LANES.slice(0, cut).filter(full), ...ends[0]],
    [...OWNER_LANES.slice(cut).filter(full), ...ends[1]],
  ];
}

/**
 * Where the owner's six stand from 1280px. The blocks with something in them
 * keep their order, cut into two lanes; the empty ones go under them, wherever
 * they make the two end nearest each other. Three and three left half the page
 * blank beside three empty blocks.
 */
export function placeOwnerLanes(
  blocks: ReadonlyArray<LaneBlock<OwnerLane>>,
): OwnerPlacement {
  const empty = blocks.flatMap((block) => (block.empty ? [block.name] : []));
  const options: OwnerPlacement[] = [];
  // from the last: of two equal answers, the first lane holds what there is to see
  for (let cut = OWNER_LANES.length; cut >= 0; cut--) {
    for (let first = 0; first <= empty.length; first++) {
      options.push({ cut, ends: [empty.slice(0, first), empty.slice(first)] });
    }
  }
  return evenest(
    [options[0] ?? OWNER_BUSY, ...options.slice(1)],
    (option) => ownerLanesOf(option, blocks),
    blocks,
  );
}

/** A visitor's blocks in the page's order */
export const VISITOR_LANES = [
  'you-both-watch',
  'also-watching',
  'where-your-tastes-split',
] as const;
export type VisitorLane = (typeof VISITOR_LANES)[number];

export type VisitorPlacement = Readonly<{
  /** The one with a lane to itself */
  alone: VisitorLane;
  /** The three as the stack has them */
  order: ReadonlyArray<VisitorLane>;
}>;

/** The placeholder's, and a profile's whose reads failed */
export const VISITOR_BUSY: VisitorPlacement = {
  alone: 'you-both-watch',
  order: VISITOR_LANES,
};

/**
 * Three blocks over two lanes: one has a lane to itself, the other two keep
 * the stack's order, and its first block always opens the first lane
 */
export function visitorLanesOf({
  alone,
  order,
}: VisitorPlacement): Lanes<VisitorLane> {
  const paired = order.filter((name) => name !== alone);
  return alone === order[0] ? [[alone], paired] : [paired, [alone]];
}

/** Where a visitor's three stand, in the stack and side by side */
export function placeVisitorLanes(
  blocks: ReadonlyArray<LaneBlock<VisitorLane>>,
): VisitorPlacement {
  const order = stackOf(blocks);
  const [first, ...others] = order.map((alone) => ({ alone, order }));
  return evenest([first ?? VISITOR_BUSY, ...others], visitorLanesOf, blocks);
}
