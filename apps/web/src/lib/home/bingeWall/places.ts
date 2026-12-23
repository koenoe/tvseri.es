import type { BingeWall } from '@tvseri.es/schemas';
import type { CSSProperties } from 'react';

import { layoutWall, type WallBox, type WallSize } from './layout';

/**
 * The walls laid out on the server for the three shapes the section takes
 * (`wall.module.css` picks one by width), every box as a share of the wall.
 * A share keeps each picture's area its time however far the wall stretches,
 * so the page needs no measuring: the first paint is the wall itself.
 */

/** The size each shape is laid out at: a phone, a folded Duo to an unfolded one upright, and wide */
export const WALL_SHAPES = {
  p: { height: 580, width: 326 },
  t: { height: 700, width: 605 },
  w: { height: 560, width: 1216 },
} as const satisfies Readonly<Record<string, WallSize>>;

type Shape = keyof typeof WALL_SHAPES;

const SHAPES = Object.keys(WALL_SHAPES) as ReadonlyArray<Shape>;

/** `sizes` for either file */
export type PictureSizes = Readonly<
  Record<keyof typeof PICTURE_SHAPES, string>
>;

/** A picture's place in each shape (`--p`, `--t`, `--w`) */
export type TilePlace = Readonly<{
  sizes: PictureSizes;
  style: CSSProperties;
}>;

/** What a wall is laid out by: how long each picture takes */
export type TimedWall = Pick<BingeWall, 'key'> &
  Readonly<{ picks: ReadonlyArray<Readonly<{ minutes: number }>> }>;

export type PlacedWall<W extends TimedWall = BingeWall> = Readonly<{
  tiles: ReadonlyArray<TilePlace>;
  wall: W;
}>;

const share = (part: number, whole: number) =>
  Number(((part / whole) * 100).toFixed(3));

/** A box as CSS `inset`: its distance to each side */
const insetOf = ({ height, width, x, y }: WallBox, whole: WallSize): string =>
  [
    share(y, whole.height),
    share(whole.width - x - width, whole.width),
    share(whole.height - y - height, whole.height),
    share(x, whole.width),
  ]
    .map((side) => `${side}%`)
    .join(' ');

/** Width over height of the two pictures a series has */
const PICTURE_SHAPES = { backdrop: 16 / 9, poster: 2 / 3 } as const;

/** A picture takes the box's full width, and at least this much of its height (`.picture`) */
export const PICTURE_LEAST = 0.62;

/** How wide a picture is drawn in the box, as `sizes` for the three shapes */
const sizesFor = (
  picture: keyof typeof PICTURE_SHAPES,
  boxes: Readonly<Partial<Record<Shape, WallSize>>>,
) => {
  const widthIn = (shape: Shape) => {
    const { height, width } = boxes[shape] ?? WALL_SHAPES[shape];
    return Math.ceil(
      Math.max(width, height * PICTURE_LEAST * PICTURE_SHAPES[picture]),
    );
  };
  return `(min-width: 56rem) ${widthIn('w')}px, (min-width: 28.75rem) ${widthIn('t')}px, ${widthIn('p')}px`;
};

/**
 * Each wall's pictures in place, and where each shorter wall lies in the next
 * (`--pw1`, `--ph1`: the first in the second, as shares of it, on a phone),
 * for the element that holds them all
 */
export function placeWalls<W extends TimedWall>(
  walls: ReadonlyArray<W>,
): Readonly<{
  nests: CSSProperties;
  placed: ReadonlyArray<PlacedWall<W>>;
}> {
  const nests: Record<string, number> = {};
  const placed = walls.map((wall, level): PlacedWall<W> => {
    const minutes = wall.picks.map((pick) => pick.minutes);
    const boxes = SHAPES.map((shape) => {
      const whole = WALL_SHAPES[shape];
      const { nest, tiles } = layoutWall(minutes, whole, level > 0);
      if (nest) {
        nests[`--${shape}w${level}`] = share(nest.width, whole.width) / 100;
        nests[`--${shape}h${level}`] = share(nest.height, whole.height) / 100;
      }
      const inOrder = [...tiles].sort((a, b) => a.index - b.index);
      return { inOrder, shape, whole };
    });
    const tiles = wall.picks.map((_, index): TilePlace => {
      const style: Record<string, string> = {};
      const drawn: Partial<Record<Shape, WallSize>> = {};
      for (const { inOrder, shape, whole } of boxes) {
        const box = inOrder[index];
        if (box) {
          style[`--${shape}`] = insetOf(box, whole);
          drawn[shape] = box;
        }
      }
      return {
        sizes: {
          backdrop: sizesFor('backdrop', drawn),
          poster: sizesFor('poster', drawn),
        },
        style: style as CSSProperties,
      };
    });
    return { tiles, wall };
  });
  return { nests: nests as CSSProperties, placed };
}
