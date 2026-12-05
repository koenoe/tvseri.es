import { CAPTION_STACK_GAP } from '@/components/ui/tile/caption/captionStyles';
import cn from '@/lib/cn';

/**
 * Shared by the options and their ghosts, so a ghost row takes exactly the
 * boxes the results fill in.
 */

/** A member found by their handle is a chip, laid out like the recents. */
export const GRID = {
  members: 'flex flex-wrap gap-2',
  people:
    'grid grid-cols-4 gap-x-4 gap-y-6 max-md:-mx-gutter max-md:flex max-md:gap-3 max-md:overflow-x-auto max-md:px-gutter max-md:py-1 max-md:scrollbar-none',
  shows: 'grid grid-cols-4 gap-x-4 gap-y-6 max-md:grid-cols-3 max-md:gap-x-3',
} as const;

export const overlineClasses = (first: boolean) =>
  cn('mb-3 text-overline', !first && 'mt-8');

/** The shared caption (`PosterCaption`) under it */
export const SHOW = {
  poster: 'relative block aspect-2/3 rounded-10',
  tile: `relative flex min-w-0 flex-col ${CAPTION_STACK_GAP}`,
} as const;

export const PERSON = {
  face: 'relative mb-3 size-18 max-md:size-16',
  knownFor: 'mt-1 w-full justify-center max-md:hidden',
  name: 'w-full text-body-sm max-md:min-h-12',
  role: 'w-full justify-center',
  tile: 'relative flex min-w-0 flex-col items-center py-1 text-center max-md:w-24 max-md:shrink-0',
} as const;
