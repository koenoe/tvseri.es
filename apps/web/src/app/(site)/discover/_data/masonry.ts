/**
 * Genre's masonry: tiles whose width follows √(series) on one scale, packed
 * into rows that sit flush on both edges. Pure, so the cached page renders
 * the same rows every time; the widths are weights (`flex-grow`) at the
 * width they were packed for, so a row stays flush at any width.
 */

export type MasonryItem = Readonly<{
  key: string;
  /** the tile's name */
  label: string;
  /** the count line under it ("10,980 series"), '' without one */
  meta: string;
  /** what the width follows (the series count) */
  value: number;
}>;

export type MasonryTile = Readonly<{
  key: string;
  /** px at the packed width; the row's weights */
  width: number;
  /** the label's room (px): the tile is never narrower */
  min: number;
}>;

export type MasonryRows = ReadonlyArray<ReadonlyArray<MasonryTile>>;

export type MasonryOptions = Readonly<{
  /** the row's width (px) */
  width: number;
  gap: number;
  /** the row counts to try; the one with the least stretch wins */
  rows: ReadonlyArray<number>;
  /** the name's font size, for its estimated width */
  fontSize: number;
  /** the tile's side padding */
  padding: number;
  /** a phone tile may wrap its name to two lines and drops the count's icon */
  wrap: boolean;
}>;

/**
 * The board's two packings: three rows across 1216 from md, seven rows (of
 * two or three) across a phone's 326 (390 less the 32px gutters). The row
 * counts are fixed, so the skeleton (no counts yet) is as tall as the loaded
 * rows. Narrower than packed, a row wraps a tile that would go under its
 * label onto a line of its own (`flex-wrap` and the tile's `min`).
 */
export const GENRE_MASONRY = {
  desktop: {
    fontSize: 16,
    gap: 12,
    padding: 18,
    rows: [3],
    width: 1216,
    wrap: false,
  },
  phone: {
    fontSize: 15,
    gap: 10,
    padding: 12,
    rows: [7],
    width: 326,
    wrap: true,
  },
} as const satisfies Readonly<Record<string, MasonryOptions>>;

type Sized = { item: MasonryItem; index: number; need: number; w: number };

// Inter's average advance (semibold name) and the 12px count line's, per character
const NAME_ADVANCE = 0.64;
const META_ADVANCE = 6.1;
const META_ICON = 18;
// a tile drawn narrower than its label costs this much (never the pick)
const SQUEEZED = 10;

const needOf = (item: MasonryItem, options: MasonryOptions) => {
  const { fontSize, padding, wrap } = options;
  const longestWord = Math.max(
    ...item.label.split(' ').map((word) => word.length),
  );
  const chars = wrap
    ? Math.max(item.label.length / 2 + 2, longestWord)
    : item.label.length;
  const name = NAME_ADVANCE * fontSize * chars;
  const meta = item.meta
    ? META_ADVANCE * item.meta.length + (wrap ? 0 : META_ICON)
    : 0;
  return Math.max(name, meta) + 2 * padding;
};

const rowSum = (row: ReadonlyArray<Sized>) =>
  row.reduce((sum, tile) => sum + tile.w, 0);

const stretchOf = (row: ReadonlyArray<Sized>, options: MasonryOptions) =>
  (options.width - options.gap * (row.length - 1)) / rowSum(row);

/** The worst row's stretch (as |log|), plus a penalty per tile under its label */
const costOf = (
  rows: ReadonlyArray<ReadonlyArray<Sized>>,
  options: MasonryOptions,
) => {
  let cost = 0;
  for (const row of rows) {
    if (row.length === 0) {
      return Number.POSITIVE_INFINITY;
    }
    const f = stretchOf(row, options);
    const squeezed = row.filter((tile) => tile.w * f < tile.need - 0.5).length;
    cost = Math.max(cost, Math.abs(Math.log(f)) + SQUEEZED * squeezed);
  }
  return cost;
};

/**
 * Widths on one √ scale, never under a label's room and never narrower than
 * an item with a smaller value (a running maximum in value order), scaled so
 * the rows hold them
 */
function sizeItems(
  items: ReadonlyArray<MasonryItem>,
  rowCount: number,
  options: MasonryOptions,
) {
  const sized: Sized[] = items.map((item, index) => ({
    index,
    item,
    need: needOf(item, options),
    w: 0,
  }));
  const room =
    rowCount * options.width - (items.length - rowCount) * options.gap;
  const ordered = [...sized].sort(
    (a, b) => a.item.value - b.item.value || a.index - b.index,
  );
  const widthsAt = (k: number) => {
    let run = 0;
    for (const tile of ordered) {
      run = Math.max(
        run,
        tile.need,
        k * Math.sqrt(Math.max(tile.item.value, 0)),
      );
      tile.w = run;
    }
    return rowSum(sized);
  };
  let lo = 0;
  let hi = 20;
  for (let step = 0; step < 60; step++) {
    const k = (lo + hi) / 2;
    if (widthsAt(k) < room) {
      lo = k;
    } else {
      hi = k;
    }
  }
  widthsAt(lo);
  return sized;
}

/** Largest first into the shortest row, then single moves and swaps while the worst row improves */
function balance(
  sized: ReadonlyArray<Sized>,
  rowCount: number,
  options: MasonryOptions,
) {
  let rows: Sized[][] = Array.from({ length: rowCount }, () => []);
  const span = (row: ReadonlyArray<Sized>) =>
    rowSum(row) + options.gap * row.length;
  for (const tile of [...sized].sort(
    (a, b) => b.w - a.w || a.index - b.index,
  )) {
    let target = rows[0] as Sized[];
    for (const row of rows) {
      if (
        span(row) < span(target) ||
        (span(row) === span(target) && row.length < target.length)
      ) {
        target = row;
      }
    }
    target.push(tile);
  }
  let best = costOf(rows, options);
  const tryRows = (candidate: Sized[][]) => {
    const cost = costOf(candidate, options);
    if (cost < best - 1e-9) {
      rows = candidate;
      best = cost;
      return true;
    }
    return false;
  };
  const copy = () => rows.map((row) => [...row]);
  let improved = true;
  while (improved) {
    improved = false;
    search: for (let a = 0; a < rowCount; a++) {
      for (let b = 0; b < rowCount; b++) {
        if (a === b) {
          continue;
        }
        for (let i = 0; i < (rows[a]?.length ?? 0); i++) {
          const moved = copy();
          const [tile] = moved[a]?.splice(i, 1) ?? [];
          if (tile) {
            moved[b]?.push(tile);
          }
          if (tryRows(moved)) {
            improved = true;
            break search;
          }
          for (let j = 0; j < (rows[b]?.length ?? 0); j++) {
            const swapped = copy();
            const left = swapped[a]?.[i];
            const right = swapped[b]?.[j];
            if (left && right) {
              (swapped[a] as Sized[])[i] = right;
              (swapped[b] as Sized[])[j] = left;
            }
            if (tryRows(swapped)) {
              improved = true;
              break search;
            }
          }
        }
      }
    }
  }
  return { cost: best, rows };
}

const maxWidth = (row: ReadonlyArray<Sized>) =>
  Math.max(...row.map((tile) => tile.w));
const firstIndex = (row: ReadonlyArray<Sized>) =>
  Math.min(...row.map((tile) => tile.index));

function packRows(
  items: ReadonlyArray<MasonryItem>,
  rowCount: number,
  options: MasonryOptions,
) {
  const { rows } = balance(
    sizeItems(items, rowCount, options),
    rowCount,
    options,
  );
  // the widest row first; rows alternate widest-first and narrowest-first so
  // the big tiles don't stack in one column
  const ordered = [...rows].sort(
    (a, b) => maxWidth(b) - maxWidth(a) || firstIndex(a) - firstIndex(b),
  );
  let stretch = 1;
  const packed = ordered.map((row, rowIndex) => {
    const sorted = [...row].sort((a, b) =>
      rowIndex % 2 === 0
        ? b.w - a.w || a.index - b.index
        : a.w - b.w || a.index - b.index,
    );
    const f = stretchOf(sorted, options);
    const squeezed = sorted.some((tile) => tile.w * f < tile.need - 0.5);
    stretch = Math.max(stretch, f, 1 / f) + (squeezed ? SQUEEZED : 0);
    return sorted.map((tile) => ({
      key: tile.item.key,
      min: tile.need,
      width: tile.w * f,
    }));
  });
  return { rows: packed, stretch };
}

/**
 * The rows for `items` at `options.width`: each tile's width (∝ √value,
 * never under its label, more never narrower), rows flush on both edges,
 * at the row count that stretches least.
 */
export function packMasonry(
  items: ReadonlyArray<MasonryItem>,
  options: MasonryOptions,
): Readonly<{ rows: MasonryRows; stretch: number }> {
  let best: ReturnType<typeof packRows> | null = null;
  for (const rowCount of options.rows) {
    if (rowCount > items.length) {
      continue;
    }
    const packed = packRows(items, rowCount, options);
    if (!best || packed.stretch < best.stretch) {
      best = packed;
    }
  }
  return best ?? { rows: [], stretch: 1 };
}
