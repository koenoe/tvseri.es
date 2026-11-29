import { HIT_ALL } from '@/components/ui/button/hitArea';

import type { ExpandLayout } from './ExpandButton';

/**
 * The fold control's dashed pill, the one look for "Show all". The outline
 * gives the control an edge where bare text would float under a list, and
 * the dashes say there is more behind it. Two sizes of the same pill, by
 * where the fold sits:
 *
 * - `FOLD_PILL` (44px) under a page section: the show page's episode wall,
 *   every profile lane's foot, the calendar's No date yet.
 * - `FOLD_PILL_SMALL` (32px, 40px to the pointer) inside a card, where the
 *   section's pill would outweigh the card's own lines: a History run.
 */
export const FOLD_PILL_CLASS =
  'inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-white/22 border-dashed px-5.5 font-medium text-body-sm text-white/80 transition-colors hover:bg-white/6';

export const FOLD_PILL: ExpandLayout = { button: FOLD_PILL_CLASS, chevron: 15 };

/**
 * The pill inside a card: 32px in the meta type, its target reaching 4px
 * past it (keep 4px clear around it). Exported as its layout only until a
 * second place needs the class (knip)
 */
const FOLD_PILL_SMALL_CLASS = `relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/22 border-dashed px-3.5 font-medium text-meta leading-none text-white/80 transition-colors hover:bg-white/6 ${HIT_ALL[4]}`;

export const FOLD_PILL_SMALL: ExpandLayout = {
  button: FOLD_PILL_SMALL_CLASS,
  chevron: 13,
};
