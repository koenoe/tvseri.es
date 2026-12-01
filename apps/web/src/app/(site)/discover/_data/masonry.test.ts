import { describe, expect, it } from 'vitest';

import {
  GENRE_MASONRY,
  type MasonryItem,
  type MasonryRows,
  packMasonry,
} from './masonry';

// The fifteen genres with their counts on 30 Nov 2026 (the board's data);
// TMDB's count stops at 20,000 ("20,000+")
const COUNTS: ReadonlyArray<readonly [string, number]> = [
  ['Drama', 20000],
  ['Crime', 10980],
  ['Comedy', 20000],
  ['Mystery', 8510],
  ['Sci-Fi & Fantasy', 9706],
  ['Action & Adventure', 10570],
  ['War & Politics', 3057],
  ['Documentary', 20000],
  ['Animation', 15749],
  ['Family', 10670],
  ['Western', 399],
  ['Reality', 20000],
  ['Horror', 545],
  ['Thriller', 783],
  ['Romance', 7550],
];

const item = ([label, value]: readonly [string, number]): MasonryItem => ({
  key: label,
  label,
  meta: `${value === 20000 ? '20,000+' : value.toLocaleString('en-GB')} series`,
  value,
});

const GENRES = COUNTS.map(item);

const filled = (rows: MasonryRows, gap: number) =>
  rows.map(
    (row) =>
      row.reduce((sum, tile) => sum + tile.width, 0) + gap * (row.length - 1),
  );

/** The invariants every packing keeps, at the width it was packed for */
function expectWellPacked(
  rows: MasonryRows,
  items: ReadonlyArray<MasonryItem>,
  { gap, width }: Readonly<{ gap: number; width: number }>,
) {
  // every item exactly once
  expect(
    rows
      .flat()
      .map((tile) => tile.key)
      .sort(),
  ).toEqual(items.map((entry) => entry.key).sort());
  // each row flush on both edges
  for (const total of filled(rows, gap)) {
    expect(total).toBeCloseTo(width, 6);
  }
  const value = new Map(items.map((entry) => [entry.key, entry.value]));
  for (const row of rows) {
    for (const tile of row) {
      // never narrower than its label
      expect(tile.width).toBeGreaterThanOrEqual(tile.min - 0.5);
    }
    // within a row, more series is never narrower
    for (const a of row) {
      for (const b of row) {
        if ((value.get(a.key) ?? 0) < (value.get(b.key) ?? 0)) {
          expect(a.width).toBeLessThanOrEqual(b.width + 1);
        }
      }
    }
  }
}

describe('packMasonry (Discover’s genre tiles, sized by series)', () => {
  it('packs the desktop’s three rows flush at 1216, each tile at least its label, more series never narrower', () => {
    const { gap, width } = GENRE_MASONRY.desktop;
    const packed = packMasonry(GENRES, GENRE_MASONRY.desktop);
    expect(packed.rows).toHaveLength(3);
    expectWellPacked(packed.rows, GENRES, { gap, width });
    // rows stretch less than 20% to sit flush
    expect(packed.stretch).toBeLessThan(1.2);
  });

  it('picks the phone’s row count with the least stretch, flush at a phone’s width', () => {
    const { gap, width } = GENRE_MASONRY.phone;
    const packed = packMasonry(GENRES, GENRE_MASONRY.phone);
    expect(packed.rows.length).toBeGreaterThanOrEqual(4);
    expect(packed.rows.length).toBeLessThanOrEqual(7);
    expectWellPacked(packed.rows, GENRES, { gap, width });
    expect(packed.stretch).toBeLessThan(1.2);
    // two or three to a row on a phone
    for (const row of packed.rows) {
      expect(row.length).toBeGreaterThanOrEqual(2);
      expect(row.length).toBeLessThanOrEqual(3);
    }
  });

  it('gives a genre with more series a wider tile than one with far fewer', () => {
    const packed = packMasonry(GENRES, GENRE_MASONRY.desktop);
    const width = new Map(
      packed.rows.flat().map((tile) => [tile.key, tile.width]),
    );
    expect(width.get('Drama')).toBeGreaterThan(width.get('Western') ?? 0);
    expect(width.get('Animation')).toBeGreaterThan(width.get('Horror') ?? 0);
  });

  it('still packs flush without counts: every genre at the same weight', () => {
    const plain = COUNTS.map(([label]) => ({
      key: label,
      label,
      meta: '',
      value: 1,
    }));
    for (const options of [GENRE_MASONRY.desktop, GENRE_MASONRY.phone]) {
      const packed = packMasonry(plain, options);
      expectWellPacked(packed.rows, plain, options);
    }
  });

  it('gives the same rows for the same input (the page is cached whole)', () => {
    expect(packMasonry(GENRES, GENRE_MASONRY.phone)).toEqual(
      packMasonry(GENRES, GENRE_MASONRY.phone),
    );
  });
});
