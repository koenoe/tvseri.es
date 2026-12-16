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
/**
 * The welcome's card is its step's one section: a level-2 title at the
 * step's weight, the count beside the filter, the filter only when there is
 * something to filter
 */
export const PICK_TITLE_CLASS =
  'min-w-0 break-words text-body font-semibold text-white';
export const PICK_TOOLS_CLASS =
  'ml-auto flex items-center gap-3 max-md:w-full max-md:flex-wrap';
/** The welcome's count beside the filter ("2 picked") */
export const PICK_COUNT_CLASS = 'text-meta text-white/60 tabular-nums';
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

/** The welcome's card is its step's one section: more air, its fold centred */
export const PICK_CARD_CLASS = cn(POPULAR_CARD_CLASS, 'gap-7 md:p-7');
export const PICK_MORE_CLASS = cn(POPULAR_MORE_CLASS, 'self-center pt-1');
