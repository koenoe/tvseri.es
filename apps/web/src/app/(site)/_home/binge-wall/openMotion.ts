import { EASE_OUT_CSS, SHEET_EASE_CSS } from '@/components/motion/ease';
import { growFromBox, shrinkToBox } from '@/components/motion/growFromBox';
import { PICTURE_LEAST } from '@/lib/home/bingeWall/places';
import { REDUCED_MOTION } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';

/**
 * How a picture opens over the wall and goes back: one picture, the same crop
 * at both ends, growing from its own place; then its words and buttons, all at
 * once. With reduced motion the two cross-fade instead.
 */

const OPEN_MS = 520;
const CLOSE_MS = 420;
/** The words come once the picture nearly fills the wall, and go at once */
const WORDS = { delay: 220, duration: 200 } as const;
const WORDS_OUT_MS = 140;
const SHADE_MS = 360;
const FADE_MS = 200;
const FADE_OUT_MS = 160;
/** The wall's corners (`WALL_TILE`) */
const RADIUS = 10;
/** How far down each picture is cropped, where it is (`wall.module.css`) */
const CROP = { backdrop: 0.3, poster: 0 } as const;

/** The picture a tile draws, and its file as it is loaded */
export type TilePicture = Readonly<{
  kind: 'backdrop' | 'poster';
  still: string | undefined;
}>;

const kindOf = (picture: HTMLElement): TilePicture['kind'] =>
  picture.dataset.picture === 'poster' ? 'poster' : 'backdrop';

/** Of a tile's two, the one its shape shows (`wall.module.css`) */
export function pictureOf(tile: HTMLElement): TilePicture {
  const drawn = [...tile.querySelectorAll<HTMLElement>('[data-picture]')].find(
    (picture) => getComputedStyle(picture).opacity !== '0',
  );
  return {
    kind: drawn ? kindOf(drawn) : 'backdrop',
    still: drawn?.querySelector('img')?.currentSrc || undefined,
  };
}

export type OpenedParts = Readonly<{
  frame: HTMLElement;
  /** The backdrop, and the poster where there is one */
  pictures: ReadonlyArray<HTMLElement>;
  /** What darkens the picture under the words */
  shade: HTMLElement;
  /** The tile's picture */
  shown: TilePicture;
  words: ReadonlyArray<HTMLElement>;
}>;

const IN = [{ opacity: 0 }, { opacity: 1 }];
const OUT = [{ opacity: 1 }, { opacity: 0 }];

/** The whole picture where `tile` crops it, as a transform of the opened one */
function asInTile(picture: HTMLElement, tile: DOMRect): string {
  const own = picture.getBoundingClientRect();
  const shape = own.width / own.height;
  const height = Math.max(tile.width / shape, tile.height * PICTURE_LEAST);
  const width = height * shape;
  const left = tile.left + (tile.width - width) / 2;
  const top =
    tile.top + Math.min(0, tile.height - height) * CROP[kindOf(picture)];
  return `translate(${left - own.left}px, ${top - own.top}px) scale(${width / own.width})`;
}

/**
 * The tile's picture where the card draws the other: it fades into it on the
 * way in, and comes back over it on the way out
 */
const passing = ({ pictures, shown }: OpenedParts) =>
  pictures.filter(
    (picture) =>
      kindOf(picture) === shown.kind &&
      getComputedStyle(picture).opacity === '0',
  );

const canMove = ({ frame }: OpenedParts) => typeof frame.animate === 'function';

const real = (animations: ReadonlyArray<Animation | null>) =>
  animations.filter((animation) => animation !== null);

export function openFrom(
  parts: OpenedParts,
  tile: HTMLElement,
): ReadonlyArray<Animation> {
  if (!canMove(parts)) {
    return [];
  }
  const { frame, pictures, shade, words } = parts;
  if (matchesNow(REDUCED_MOTION)) {
    return [frame.animate(IN, { duration: FADE_MS, easing: EASE_OUT_CSS })];
  }
  const from = tile.getBoundingClientRect();
  return real([
    growFromBox(frame, from, { duration: OPEN_MS, radius: RADIUS }),
    ...passing(parts).map((picture) =>
      picture.animate(OUT, { duration: SHADE_MS }),
    ),
    ...pictures.map((picture) =>
      picture.animate(
        { transform: [asInTile(picture, from), 'none'] },
        { duration: OPEN_MS, easing: SHEET_EASE_CSS },
      ),
    ),
    shade.animate(IN, { duration: SHADE_MS }),
    ...words.map((element) =>
      element.animate(IN, {
        ...WORDS,
        easing: EASE_OUT_CSS,
        fill: 'backwards',
      }),
    ),
  ]);
}

/** Where it stands, for the wall moving on under it, or with reduced motion */
const fadeOut = ({ frame }: OpenedParts) => [
  frame.animate(OUT, { duration: FADE_OUT_MS, fill: 'forwards' }),
];

function shrinkTo(parts: OpenedParts, tile: HTMLElement) {
  const { frame, pictures, shade, words } = parts;
  const to = tile.getBoundingClientRect();
  return real([
    shrinkToBox(frame, to, { duration: CLOSE_MS, radius: RADIUS }),
    ...passing(parts).map((picture) =>
      picture.animate(IN, { duration: SHADE_MS, fill: 'forwards' }),
    ),
    ...pictures.map((picture) =>
      picture.animate(
        { transform: ['none', asInTile(picture, to)] },
        { duration: CLOSE_MS, easing: SHEET_EASE_CSS, fill: 'forwards' },
      ),
    ),
    ...[shade, ...words].map((element) =>
      element.animate(OUT, { duration: WORDS_OUT_MS, fill: 'forwards' }),
    ),
    // the tile's own words come back through it
    frame.animate(OUT, {
      delay: CLOSE_MS - 20,
      duration: WORDS_OUT_MS,
      fill: 'forwards',
    }),
  ]);
}

/**
 * The way back, then `done`. A picture still opening turns round from where
 * it is; one the wall leaves behind (`toTile` false) fades where it stands.
 */
export function closeTo(
  parts: OpenedParts,
  tile: HTMLElement,
  opening: ReadonlyArray<Animation>,
  toTile: boolean,
  done: () => void,
): void {
  const moving = opening.some(({ playState }) => playState === 'running');
  let leaving = opening;
  if (!canMove(parts)) {
    leaving = [];
  } else if (!toTile || matchesNow(REDUCED_MOTION)) {
    leaving = fadeOut(parts);
  } else if (moving) {
    for (const animation of opening) {
      animation.reverse();
    }
  } else {
    leaving = shrinkTo(parts, tile);
  }
  Promise.all(leaving.map(({ finished }) => finished))
    .catch(() => undefined)
    .then(() => {
      // gone in this frame, before React takes it out in the next
      parts.frame.style.visibility = 'hidden';
      done();
    });
}
