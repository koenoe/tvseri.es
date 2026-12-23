import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import styles from './wall.module.css';

/**
 * What to binge's layout, shared by the island and its placeholder: the
 * heading, the slider and the wall. The slider sits beside the heading where
 * there is room (from 56rem: an unfolded Duo on its side), else under the
 * wall, by the thumb.
 */
export const WALL_SECTION = cn(
  PAGE_COLUMN,
  styles.zoom,
  'grid grid-cols-1 [grid-template-areas:"title"_"wall"_"slider"] min-[56rem]:grid-cols-[minmax(0,1fr)_380px] min-[56rem]:gap-x-10 min-[56rem]:[grid-template-areas:"title_slider"_"wall_wall"] lg:grid-cols-[minmax(0,1fr)_420px]',
);

/** One line on a 320 screen too, or the wall would jump as its name changes */
export const WALL_TITLE =
  'mb-4 self-center text-title-2 text-white [grid-area:title] max-[374px]:text-title-3 min-[56rem]:mb-3';

/**
 * As tall as each shape was laid out for: shorter on a folded Duo and on an
 * unfolded one's side, whose screens are. The 2px round every picture stay
 * outside the column, so the pictures end on it.
 */
export const WALL =
  'relative isolate -mx-0.5 h-145 touch-pan-y overflow-hidden [grid-area:wall] min-[25.875rem]:h-155 min-[28.75rem]:h-130 sm:h-175 min-[56rem]:h-115 lg:h-140';

export const WALL_TILE = cn(styles.tile, 'overflow-hidden rounded-10');

const LEVELS = [styles.level0, styles.level1, styles.level2, styles.level3];

/** The class that makes an element wall `level`'s (its scale and its place in the next) */
export const levelClass = (level: number) => LEVELS[level];

const NESTS = [undefined, styles.nest1, styles.nest2, styles.nest3];

/** The place of the wall before `level`, in its corner */
const nestAt = (level: number, className: string) =>
  cn(LEVELS[level], NESTS[level], 'rounded-10', className);

/** The shorter wall's name on it, over the whole corner: a press zooms in */
export const nestClass = (level: number) =>
  nestAt(
    level,
    cn(
      styles.nest,
      'z-10 cursor-pointer bg-linear-to-t from-art-shade/88 via-art-shade/50 via-40% to-art-shade/20 focus-visible:-outline-offset-2',
    ),
  );
export const NEST_NAME =
  'absolute bottom-2.5 left-3 whitespace-nowrap text-body-sm font-semibold text-white md:bottom-3.5 md:left-4.5';
/** "Weekend" in a phone's corner, as under its slider */
export const NEST_SHORT = 'min-[28.75rem]:hidden';
export const NEST_LONG = 'max-[28.75rem]:hidden';

/** The corner in the placeholder: its box, at rest */
export const ghostNestClass = (level: number) =>
  nestAt(level, cn(styles.corner, GHOST_FILL));

export const SLIDER =
  'relative mt-3 h-16 w-full cursor-pointer touch-pan-y rounded-10 select-none [grid-area:slider] min-[56rem]:mt-0 min-[56rem]:mb-3';
/** The rail, between the first dot and the last */
export const SLIDER_RAIL =
  'pointer-events-none absolute inset-x-2 top-[21px] h-0.5 rounded-full bg-white/20';
export const SLIDER_KNOB = cn(
  styles.knob,
  'pointer-events-none absolute top-2 left-0 size-7 rounded-full bg-white shadow-[0_2px_8px_rgb(0_0_0/0.4)]',
);
export const SLIDER_DOT =
  'pointer-events-none absolute top-[18px] size-2 -translate-x-1/2 rounded-full bg-white/60';
export const SLIDER_NAME =
  'pointer-events-none absolute top-9.5 whitespace-nowrap text-meta';

export const WALL_LAYER = styles.layer;
export const WALL_WORDS = styles.words;
export const BACKDROP = cn(styles.picture, styles.backdrop);
export const POSTER = cn(styles.picture, styles.poster);
export const PICTURE_FLOOR = styles.floor;
/** Under the floor (`.floor`), over the card's own picture */
export const TILE_STILL = cn(
  styles.still,
  'absolute inset-0 z-1 transition-opacity duration-360 ease-linear',
);

/**
 * The wall under an opened picture, once that covers it (520ms): the corners'
 * soft edge would let a line of it through
 */
export const WALL_COVERED = 'invisible transition-[visibility] delay-520';

/**
 * The opened picture over the whole wall, on the pictures' own edge (2px in).
 * A size container, so the picture is sized by it (`.picture`);
 * clipped as one surface, so the corners show no light line.
 */
export const OPENED =
  'absolute inset-0.5 z-20 [container-type:size] bg-art-shade [clip-path:inset(0_round_10px)]';

/**
 * Under the opened card's words where they stand higher than in the wide one
 * (one column, and tall): the ground comes up behind all of them
 */
export const OPENED_FLOOR =
  'absolute inset-0 bg-linear-to-t from-art-shade from-38% to-art-shade/0 to-72% sm:from-20% sm:to-52% min-[56rem]:hidden';

export const OPENED_CLOSE =
  'absolute top-3.5 right-3.5 z-3 md:top-4.5 md:right-4.5';

/** The panel's three parts: stacked, then the watchlist under two, then in a line */
export const PANEL =
  'grid w-full grid-cols-1 items-center justify-items-center gap-4 rounded-12 p-4 text-center max-[374px]:p-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:justify-items-start sm:gap-x-7 sm:p-5 sm:text-left min-[56rem]:grid-cols-[auto_minmax(0,1fr)_auto] min-[56rem]:gap-x-10 min-[56rem]:pr-6';
export const PANEL_DONE =
  'relative w-full min-w-0 sm:order-2 sm:border-l sm:border-white/15 sm:pl-7 min-[56rem]:pl-10';
/** The date's line: positioned, as the date it replaces slides out of the flow */
export const PANEL_DATE = 'relative text-title-1 tabular-nums text-white';
export const PANEL_STEPS =
  'flex w-full items-center justify-between gap-1 sm:order-1 sm:gap-2 sm:w-auto';
export const PANEL_COUNT = 'text-center sm:min-w-28';
export const PANEL_WATCHLIST =
  'w-full sm:order-3 sm:col-span-2 min-[56rem]:col-span-1 min-[56rem]:w-auto';
