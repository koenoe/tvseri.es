import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { GENRE_TILES } from '@/lib/discover/hubTiles';
import { GENRE_MASONRY, type MasonryTile, packMasonry } from './masonry';

/** TMDB's count stops at 20,000 ("20,000+") */
const countArb = fc.integer({ max: 20_000, min: 0 });

const itemsOf = (counts: ReadonlyArray<number>) =>
  GENRE_TILES.map((genre, index) => {
    const count = counts[index] ?? 0;
    return {
      key: genre.slug,
      label: genre.name,
      meta: `${count >= 20_000 ? '20,000+' : count.toLocaleString('en-GB')} series`,
      value: count,
    };
  });

/**
 * How the browser lays a row out at `width` (`flex-wrap`, each tile
 * `flex-basis: 0` with its `min` as `min-width`): a tile that would run past
 * the edge starts a new line; each line then grows to the edge. Returns each
 * line's tiles at their drawn widths.
 */
function linesAt(
  row: ReadonlyArray<MasonryTile>,
  width: number,
  gap: number,
): ReadonlyArray<
  ReadonlyArray<Readonly<{ tile: MasonryTile; drawn: number }>>
> {
  const lines: MasonryTile[][] = [];
  let line: MasonryTile[] = [];
  let used = 0;
  for (const tile of row) {
    const next = line.length === 0 ? tile.min : used + gap + tile.min;
    if (line.length > 0 && next > width) {
      lines.push(line);
      line = [tile];
      used = tile.min;
    } else {
      line.push(tile);
      used = next;
    }
  }
  lines.push(line);
  return lines.map((tiles) => {
    // grow by weight; a tile that would land under its min is frozen there
    const room = width - gap * (tiles.length - 1);
    const frozen = new Set<MasonryTile>();
    let changed = true;
    let sizes = new Map<MasonryTile, number>();
    while (changed) {
      changed = false;
      const free = room - [...frozen].reduce((sum, tile) => sum + tile.min, 0);
      const weight = tiles
        .filter((tile) => !frozen.has(tile))
        .reduce((sum, tile) => sum + tile.width, 0);
      sizes = new Map(
        tiles.map((tile) => [
          tile,
          frozen.has(tile) ? tile.min : (free * tile.width) / weight,
        ]),
      );
      for (const tile of tiles) {
        if (!frozen.has(tile) && (sizes.get(tile) ?? 0) < tile.min) {
          frozen.add(tile);
          changed = true;
        }
      }
    }
    return tiles.map((tile) => ({ drawn: sizes.get(tile) ?? 0, tile }));
  });
}

// the narrowest phones' columns: 320 and 360 less the 32px gutters
const NARROW = [256, 296] as const;

describe('the genre masonry reflows (WCAG 1.4.10)', () => {
  it('fits every genre at any counts on a 320 or 360 phone: no tile runs past the edge or under its label', () => {
    fc.assert(
      fc.property(
        fc.array(countArb, {
          maxLength: GENRE_TILES.length,
          minLength: GENRE_TILES.length,
        }),
        (counts) => {
          const { gap } = GENRE_MASONRY.phone;
          const { rows } = packMasonry(itemsOf(counts), GENRE_MASONRY.phone);
          for (const width of NARROW) {
            for (const row of rows) {
              for (const line of linesAt(row, width, gap)) {
                const total =
                  line.reduce((sum, { drawn }) => sum + drawn, 0) +
                  gap * (line.length - 1);
                expect(total).toBeLessThanOrEqual(width + 0.5);
                for (const { drawn, tile } of line) {
                  expect(drawn).toBeGreaterThanOrEqual(tile.min - 0.5);
                }
              }
            }
          }
        },
      ),
    );
  });

  it('keeps its seven phone rows and three desktop rows whatever the counts, so the skeleton holds their height', () => {
    fc.assert(
      fc.property(
        fc.array(countArb, {
          maxLength: GENRE_TILES.length,
          minLength: GENRE_TILES.length,
        }),
        (counts) => {
          const items = itemsOf(counts);
          expect(packMasonry(items, GENRE_MASONRY.phone).rows).toHaveLength(7);
          expect(packMasonry(items, GENRE_MASONRY.desktop).rows).toHaveLength(
            3,
          );
        },
      ),
    );
  });
});
