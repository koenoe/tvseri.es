import { HIT_Y } from '@/components/ui/button/hitArea';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import cn from '@/lib/cn';

/** The card's box, header and tile grid: the placeholders take the same */
export const POPULAR_CARD_CLASS = cn(
  'flex flex-col gap-6',
  CARD_SURFACE,
  CARD_PAD,
);
export const POPULAR_HEAD_CLASS = '-mb-2 flex flex-wrap items-center gap-3';
/** The dot and the title stay together; the title wraps before it leaves its dot */
export const POPULAR_TITLE_CLASS = 'flex min-w-0 items-center gap-3';
export const POPULAR_FILTER_CLASS =
  'ml-auto h-10 w-70 gap-2.5 rounded-full px-4 text-white/60 max-md:w-full';
const GRID = 'grid grid-cols-3 gap-2.5 md:gap-3';
export const POPULAR_GRID_CLASS = `${GRID} md:grid-cols-[repeat(7,minmax(0,1fr))]`;
/**
 * The welcome's picker: 5 across until lg. Its card is the page's width (no
 * settings column beside it), so 7 across at 768 cut the names off and
 * crowded the logos under their + badges; Settings folds to one row of 7
 * (`restOf`), so it keeps 7.
 */
export const PICK_GRID_CLASS = `${GRID} md:grid-cols-[repeat(5,minmax(0,1fr))] lg:grid-cols-[repeat(7,minmax(0,1fr))]`;
/** "Show all 16" / "Show fewer": the fold control every Show all uses (`FoldLabel`, the chevron turns) */
export const POPULAR_MORE_CLASS = cn(
  HIT_Y[8],
  'relative -mt-2 flex cursor-pointer select-none items-center gap-1 self-start text-body-sm font-medium whitespace-nowrap text-white/80 transition-[color,scale] duration-150 hover:text-white active:scale-96',
);
