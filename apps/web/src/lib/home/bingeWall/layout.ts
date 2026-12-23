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

/** A nest narrower than this has no room for the shorter wall's name */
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

/** Width over height of the poster and the backdrop: past them a picture runs short or is cropped */
const POSTER = 2 / 3;
const BACKDROP = 16 / 9;

/** How far a split is from good: the nest's shape, and the picture the furthest from its art's */
function costOf(
  nest: WallBox,
  tiles: ReadonlyArray<WallTile>,
  { height, width }: WallSize,
): number {
  // the nest scales up to the whole wall: a little off its shape doesn't show
  const nestShape = Math.log(nest.width / nest.height / (width / height));
  const worst = Math.max(
    ...tiles.map((tile) => {
      const shape = tile.width / tile.height;
      return Math.max(shape / BACKDROP, POSTER / shape);
    }),
  );
  return (
    nestShape * nestShape * 4 +
    worst * 1.8 +
    (nest.width < NARROW_COLUMN ? 9 : 0)
  );
}

/** The nested wall in the corner, with room over it and room beside it */
type Corner = Readonly<{ beside: WallBox; nest: WallBox; over: WallBox }>;

/** One column holds the nest and what is over it; the rest stands beside */
function cornerInColumn(
  column: number,
  nest: number,
  { height, width }: WallSize,
): Corner {
  const columnWidth = width * column;
  const nestHeight = (height * nest) / column;
  const y = height - nestHeight;
  return {
    beside: { height, width: width - columnWidth, x: columnWidth, y: 0 },
    nest: { height: nestHeight, width: columnWidth, x: 0, y },
    over: { height: y, width: columnWidth, x: 0, y: 0 },
  };
}

/** One row holds the nest and what is beside it; the rest lies over both */
function cornerInRow(
  row: number,
  nest: number,
  { height, width }: WallSize,
): Corner {
  const rowHeight = height * row;
  const nestWidth = (width * nest) / row;
  const y = height - rowHeight;
  return {
    beside: { height: rowHeight, width: width - nestWidth, x: nestWidth, y },
    nest: { height: rowHeight, width: nestWidth, x: 0, y },
    over: { height: y, width, x: 0, y: 0 },
  };
}

/**
 * Every split of the pictures into those over the nested wall and those
 * beside it, in a column and in a row, the cheapest kept: at most four
 * pictures, so at most twenty-eight. On a phone a column as narrow as the
 * nest leaves only slivers over it, and a row doesn't.
 */
function nestedLayout(
  items: ReadonlyArray<Item>,
  size: WallSize,
): WallLayout | null {
  const total = sumOf(items) / (1 - NEST_SHARE);
  let best: Readonly<{ cost: number; layout: WallLayout }> | null = null;
  for (let split = 1; split < (1 << items.length) - 1; split++) {
    // by the values' own order, not the sorted one: the app counts the same
    const over = items.filter(({ index }) => (split >> index) & 1);
    const beside = items.filter(({ index }) => !((split >> index) & 1));
    const corners = [
      cornerInColumn(sumOf(over) / total + NEST_SHARE, NEST_SHARE, size),
      cornerInRow(sumOf(beside) / total + NEST_SHARE, NEST_SHARE, size),
    ];
    for (const corner of corners) {
      const { nest } = corner;
      const tiles = [
        ...squarify(over, corner.over),
        ...squarify(beside, corner.beside),
      ];
      const cost = costOf(nest, tiles, size);
      if (!best || cost < best.cost) {
        best = { cost, layout: { nest, tiles } };
      }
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
