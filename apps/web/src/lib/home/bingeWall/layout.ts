/**
 * What to binge's wall: a squarified treemap, each picture as big as the
 * time it takes, with the next shorter wall lying whole in the bottom left
 * corner of every wall but the first. The app draws the same rectangles
 * from its own port (`contract/rules/binge-wall/layout.json`), so ties are
 * settled by order (the first split wins) and never by chance.
 */

export type WallSize = Readonly<{ height: number; width: number }>;
export type WallBox = WallSize & Readonly<{ x: number; y: number }>;
/** `index`: which of the values it draws */
export type WallTile = WallBox & Readonly<{ index: number }>;
export type WallLayout = Readonly<{
  /** Where the shorter wall lies; null on the first */
  nest: WallBox | null;
  tiles: ReadonlyArray<WallTile>;
}>;

/** The shorter wall's share of the wall it lies in */
export const NEST_SHARE = 0.13;

/** A column narrower than this has no room for the shorter wall's name */
const NARROW_COLUMN = 108;

type Item = Readonly<{ index: number; value: number }>;

const sumOf = (items: ReadonlyArray<Item>) =>
  items.reduce((sum, item) => sum + item.value, 0);

/** The most stretched picture of a row along `side`, as its long over short edge */
const worstOf = (
  row: ReadonlyArray<Item>,
  side: number,
  areaPerMinute: number,
) => {
  const depth = (sumOf(row) * areaPerMinute) / side;
  return Math.max(
    ...row.map((item) => {
      const length = (item.value * areaPerMinute) / depth;
      return Math.max(length / depth, depth / length);
    }),
  );
};

/** `items` longest first, laid row by row along the box's shorter side */
function squarify(
  items: ReadonlyArray<Item>,
  box: WallBox,
): ReadonlyArray<WallTile> {
  const [first, ...others] = items;
  if (!first) {
    return [];
  }
  const { height, width, x, y } = box;
  const total = sumOf(items);
  const side = Math.min(width, height);
  const areaPerMinute = (width * height) / total;

  let row = [first];
  for (const item of others) {
    const longer = [...row, item];
    if (
      worstOf(longer, side, areaPerMinute) > worstOf(row, side, areaPerMinute)
    ) {
      break;
    }
    row = longer;
  }

  const inRow = sumOf(row);
  const across = width < height;
  const depth = (inRow / total) * (across ? height : width);
  let along = 0;
  const tiles = row.map(({ index, value }): WallTile => {
    const length = (value / inRow) * side;
    const start = along;
    along += length;
    return across
      ? { height: depth, index, width: length, x: x + start, y }
      : { height: length, index, width: depth, x, y: y + start };
  });
  const rest = across
    ? { height: height - depth, width, x, y: y + depth }
    : { height, width: width - depth, x: x + depth, y };
  return [...tiles, ...squarify(items.slice(row.length), rest)];
}

/** How far a split is from good: the nest's shape first, then the worst picture's */
function costOf(
  nest: WallBox,
  tiles: ReadonlyArray<WallTile>,
  { height, width }: WallSize,
): number {
  // the nest scales up to the whole wall, so it should have its shape
  const nestShape = Math.abs(
    Math.log(nest.width / nest.height / (width / height)),
  );
  const worst = Math.max(
    ...tiles.map((tile) =>
      Math.max(tile.width / tile.height, (tile.height / tile.width) * 0.8),
    ),
  );
  return nestShape * 5 + worst * 0.35 + (nest.width < NARROW_COLUMN ? 9 : 0);
}

/**
 * Every split of the pictures into those over the nested wall and those
 * beside it, the cheapest kept: at most four pictures, so at most fourteen
 */
function nestedLayout(
  items: ReadonlyArray<Item>,
  size: WallSize,
): WallLayout | null {
  const { height, width } = size;
  const nestValue = (sumOf(items) * NEST_SHARE) / (1 - NEST_SHARE);
  const total = sumOf(items) + nestValue;
  let best: Readonly<{ cost: number; layout: WallLayout }> | null = null;
  for (let split = 1; split < (1 << items.length) - 1; split++) {
    // by the values' own order, not the sorted one: the app counts the same
    const over = items.filter(({ index }) => (split >> index) & 1);
    const beside = items.filter(({ index }) => !((split >> index) & 1));
    const column = sumOf(over) + nestValue;
    const columnWidth = (width * column) / total;
    const nestHeight = (height * nestValue) / column;
    const nest = {
      height: nestHeight,
      width: columnWidth,
      x: 0,
      y: height - nestHeight,
    };
    const tiles = [
      ...squarify(over, {
        height: height - nestHeight,
        width: columnWidth,
        x: 0,
        y: 0,
      }),
      ...squarify(beside, {
        height,
        width: width - columnWidth,
        x: columnWidth,
        y: 0,
      }),
    ];
    const cost = costOf(nest, tiles, size);
    if (!best || cost < best.cost) {
      best = { cost, layout: { nest, tiles } };
    }
  }
  return best?.layout ?? null;
}

/**
 * `values` (minutes) as pictures in `size`; `nested`: with room for the
 * shorter wall, which needs two pictures to lie between
 */
export function layoutWall(
  values: ReadonlyArray<number>,
  size: WallSize,
  nested: boolean,
): WallLayout {
  const items = values
    .map((value, index): Item => ({ index, value }))
    .sort((a, b) => b.value - a.value || a.index - b.index);
  return (
    (nested && nestedLayout(items, size)) || {
      nest: null,
      tiles: squarify(items, { ...size, x: 0, y: 0 }),
    }
  );
}
