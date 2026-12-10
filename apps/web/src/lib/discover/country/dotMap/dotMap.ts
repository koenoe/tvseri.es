import 'server-only';

import { brotliDecompressSync } from 'node:zlib';

import { DOT_MAP_DATASET } from './dataset';
import {
  type DotMapVariant,
  decodeRuns,
  dotPaths,
  encodeRuns,
  extractWindow,
  FIRST_COUNTRY,
  markOwn,
  WINDOWS,
} from './grid';

const unpack = (base64: string) =>
  new Uint8Array(brotliDecompressSync(Buffer.from(base64, 'base64')));

/** Each world grid is decoded once per server process, on first use */
const worlds = new Map<DotMapVariant, Uint8Array>();

const world = (variant: DotMapVariant) => {
  let grid = worlds.get(variant);
  if (!grid) {
    const { grid: packed, rows } = DOT_MAP_DATASET[variant];
    const cols = Math.round(WINDOWS[variant].cellsPerDegree * 360);
    grid = decodeRuns(unpack(packed), cols * rows);
    worlds.set(variant, grid);
  }
  return grid;
};

const VALUE = new Map(
  DOT_MAP_DATASET.codes.map((code, index) => [code, FIRST_COUNTRY + index]),
);

/**
 * A country's window as `CELL` values, row-major (`WINDOWS[variant]`'s cols ×
 * rows), or undefined when Natural Earth has no shape for the code.
 */
const dotMapCells = (
  code: string,
  variant: DotMapVariant,
): Uint8Array | undefined => {
  const iso = code.toUpperCase();
  const value = VALUE.get(iso);
  const window = DOT_MAP_DATASET[variant].windows[iso];
  if (value === undefined || window === undefined) {
    return undefined;
  }
  const spec = WINDOWS[variant];
  return typeof window === 'string'
    ? decodeRuns(unpack(window), spec.cols * spec.rows)
    : markOwn(
        extractWindow(
          world(variant),
          {
            cols: Math.round(spec.cellsPerDegree * 360),
            rows: DOT_MAP_DATASET[variant].rows,
          },
          { col: window[0], row: window[1] },
          spec,
        ),
        value,
      );
};

/**
 * The two SVG paths (this country's dots, everyone else's) of a country's
 * window, or undefined when Natural Earth has no shape for the code.
 */
export const dotMapPaths = (code: string, variant: DotMapVariant) => {
  const cells = dotMapCells(code, variant);
  return cells && dotPaths(cells, WINDOWS[variant]);
};

/**
 * A country's window for the app, which draws the dots itself: the grid's
 * size and pitch, and its cells as base64 of their runs (`encodeRuns`), a
 * few hundred bytes where the SVG paths are tens of kilobytes
 */
export const dotMapWindow = (code: string, variant: DotMapVariant) => {
  const cells = dotMapCells(code, variant);
  if (!cells) {
    return undefined;
  }
  const { cols, pitch, rows } = WINDOWS[variant];
  return {
    cells: Buffer.from(encodeRuns(cells)).toString('base64'),
    cols,
    pitch,
    rows,
  };
};
