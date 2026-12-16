import { HIT_Y } from '@/components/ui/button/hitArea';

/** The region line (`RegionLine`) and its ghost (`ServicesGhost`) */
export const REGION_LINE = 'flex items-start gap-2 text-meta text-white/60';
/**
 * The line wraps with Change at its end, never cut off; below `sm` it holds
 * two lines (most countries and origins take two there), so its ghost is the
 * same height whatever the words
 */
export const REGION_TEXT = 'min-w-0 text-pretty max-sm:min-h-10';
/** Change: whole at the line's end */
export const REGION_CHANGE_WORD = 'whitespace-nowrap font-medium';
export const REGION_CHANGE = `${HIT_Y[12]} relative cursor-pointer ${REGION_CHANGE_WORD} text-meta text-white/80 underline decoration-white/30 underline-offset-3 transition-colors hover:text-white`;
