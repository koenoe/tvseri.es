import {
  PICTURE_ZOOM,
  PICTURE_ZOOM_GROUP,
} from '@/components/ui/tile/tileHover';
import cn from '@/lib/cn';

/**
 * Premieres' upright ticket: a picture, and a foot torn into a stub and its
 * words. The row gives the widths and heights (`row-tiles-ticket`).
 */

export const TICKET = cn(
  PICTURE_ZOOM_GROUP,
  'relative flex flex-col overflow-hidden rounded-(--tile-radius)',
);

/** The picture's edge stops at the foot: a line there would underline it */
export const TICKET_ART =
  'image-rim relative isolate block h-[calc(var(--row-tile)*1.5)] shrink-0 overflow-hidden rounded-t-(--tile-radius) bg-black/20 after:[clip-path:inset(0_0_1px)]';

/**
 * Slower than the other pictures' zoom (an override): a whole poster moves.
 * With reduced motion it stays as it is; a jump of a picture this size shows.
 */
export const TICKET_PICTURE = cn(
  PICTURE_ZOOM,
  'duration-300 ease-out motion-reduce:group-hover/picture:scale-100',
);

/**
 * Its notches are cut out (a mask) and not painted in the ground's colour, as
 * the lane ticket's are: here a picture lies against them. `--stub` is the
 * stub's width, where the tear is.
 */
export const TICKET_FOOT =
  'relative grid h-(--ticket-foot) grid-cols-[var(--stub)_minmax(0,1fr)] bg-white/5 transition-colors group-hover/picture:bg-white/8 [mask:radial-gradient(circle_7px_at_var(--stub)_0,#0000_97%,#000)_0_0/100%_51%_no-repeat,radial-gradient(circle_7px_at_var(--stub)_100%,#0000_97%,#000)_0_100%/100%_51%_no-repeat]';

export const TICKET_TEXT = 'grid min-w-0 content-center gap-0.5';

export const TICKET_WORDS = 'truncate text-caption font-medium text-white/80';

/** A size under the other meta lines (an override): 91px holds a whole date */
export const TICKET_FACTS = 'gap-x-3.5 text-caption tabular-nums';
export const TICKET_FACT = 'gap-1.25';
