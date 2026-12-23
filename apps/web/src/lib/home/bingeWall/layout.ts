/**
 * What to binge's wall: a treemap, each picture as big as the time it takes,
 * with the next shorter wall lying in the bottom left corner of every wall but
 * the first. Of every way to cut the wall the one that suits the pictures best
 * is kept. The app draws the same rectangles from its own port
 * (`contract/rules/binge-wall/layout.json`), so ties are settled by order (the
 * first cut wins) and never by chance.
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

/** Width over height of the poster and the backdrop: past them a picture runs short or is cropped */
const POSTER = 2 / 3;
const BACKDROP = 16 / 9;
/** A poster that runs short leaves bare colour, a cropped backdrop doesn't: narrow counts for this much more */
const NARROW = 1.15;

/** The nest's side along its own strip, as a share of the wall's: smaller is too small to press, bigger is no corner */
const NEST_LEAST = 1 / 3;
const NEST_MOST = 1 / 2;

type Item = Readonly<{ index: number; value: number }>;

const sumOf = (items: ReadonlyArray<Item>) =>
  items.reduce((sum, item) => sum + item.value, 0);

/** Tiles, and how far the worst of them is from its picture's shape */
type Cut = Readonly<{ tiles: ReadonlyArray<WallTile>; worst: number }>;

/** A box cut in two along its width or its height, the first part `share` of it */
const halvesOf = (
  { height, width, x, y }: WallBox,
  share: number,
): ReadonlyArray<readonly [WallBox, WallBox]> => {
  const across = width * share;
  const down = height * share;
  return [
    [
      { height, width: across, x, y },
      { height, width: width - across, x: x + across, y },
    ],
    [
      { height: down, width, x, y },
      { height: height - down, width, x, y: y + down },
    ],
  ];
};

/**
 * `items` (longest first) in `box`, cut in two again and again: every way
 * tried, the longest always in the first part. At most four pictures, so at
 * most a few hundred ways.
 */
function cutOf(items: ReadonlyArray<Item>, box: WallBox): Cut {
  const [longest, ...rest] = items;
  if (!longest) {
    return { tiles: [], worst: 0 };
  }
  if (rest.length === 0) {
    const shape = box.width / box.height;
    return {
      tiles: [{ index: longest.index, ...box }],
      worst: Math.max(shape / BACKDROP, (POSTER / shape) * NARROW),
    };
  }
  let best: Cut = { tiles: [], worst: Number.POSITIVE_INFINITY };
  for (let split = 0; split < (1 << rest.length) - 1; split++) {
    const first = [longest, ...rest.filter((_, at) => (split >> at) & 1)];
    const second = rest.filter((_, at) => !((split >> at) & 1));
    const share = sumOf(first) / sumOf(items);
    for (const [one, other] of halvesOf(box, share)) {
      const a = cutOf(first, one);
      const b = cutOf(second, other);
      const worst = Math.max(a.worst, b.worst);
      if (worst < best.worst) {
        best = { tiles: [...a.tiles, ...b.tiles], worst };
      }
    }
  }
  return best;
}

/** The nest in the corner of a strip, what shares the strip with it, and the rest of the wall */
type Corner = Readonly<{ nest: WallBox; rest: WallBox; strip: WallBox }>;

/**
 * The two corners for a strip whose pictures take `share` of the time: a
 * column with them over the nest, and a row with them beside it. The nest has
 * the wall's own shape, as it grows to the whole wall: with side k its strip
 * has k(1 - k) for them, of the 1 - k² all the pictures have, so
 * k = share / (1 - share). Held between its least and its most along the
 * strip, the strip's breadth follows, and the wall in it shows a little less.
 */
function cornersFor(
  share: number,
  { height, width }: WallSize,
): ReadonlyArray<Corner> {
  const along = Math.min(NEST_MOST, Math.max(NEST_LEAST, share / (1 - share)));
  const breadth = share / (1 - along + share * along);
  const column = width * breadth;
  const row = height * breadth;
  const nestHeight = height * along;
  const nestWidth = width * along;
  return [
    {
      nest: { height: nestHeight, width: column, x: 0, y: height - nestHeight },
      rest: { height, width: width - column, x: column, y: 0 },
      strip: { height: height - nestHeight, width: column, x: 0, y: 0 },
    },
    {
      nest: { height: row, width: nestWidth, x: 0, y: height - row },
      rest: { height: height - row, width, x: 0, y: 0 },
      strip: {
        height: row,
        width: width - nestWidth,
        x: nestWidth,
        y: height - row,
      },
    },
  ];
}

/** How much of the shorter wall its nest leaves out, 0 when it has the wall's shape */
const cutOffIn = (nest: WallBox, { height, width }: WallSize) => {
  const shape = nest.width / width / (nest.height / height);
  return 1 - Math.min(shape, 1 / shape);
};

/** Every split of the pictures into those in the nest's strip and the rest, in a column and in a row */
function nestedLayout(
  items: ReadonlyArray<Item>,
  size: WallSize,
): WallLayout | null {
  const total = sumOf(items);
  let best: Readonly<{ cost: number; layout: WallLayout }> | null = null;
  for (let split = 1; split < (1 << items.length) - 1; split++) {
    const inStrip = items.filter((_, at) => (split >> at) & 1);
    const others = items.filter((_, at) => !((split >> at) & 1));
    for (const corner of cornersFor(sumOf(inStrip) / total, size)) {
      const { nest, rest, strip } = corner;
      const a = cutOf(inStrip, strip);
      const b = cutOf(others, rest);
      // a big nest takes from the pictures, a cut one beheads its own
      const cost =
        Math.max(a.worst, b.worst) +
        cutOffIn(nest, size) * 4 +
        (nest.width / size.width) * (nest.height / size.height) * 2;
      if (!best || cost < best.cost) {
        best = { cost, layout: { nest, tiles: [...a.tiles, ...b.tiles] } };
      }
    }
  }
  return best?.layout ?? null;
}

/**
 * `values` (minutes) as pictures in `size`. `nested`: with room for the
 * shorter wall in the corner, which needs two pictures to lie between.
 */
export function layoutWall(
  values: ReadonlyArray<number>,
  size: WallSize,
  nested: boolean,
): WallLayout {
  const items = values
    .map((value, index): Item => ({ index, value }))
    .sort((a, b) => b.value - a.value || a.index - b.index);
  const nest = nested ? nestedLayout(items, size) : null;
  return (
    nest ?? { nest: null, tiles: cutOf(items, { ...size, x: 0, y: 0 }).tiles }
  );
}
