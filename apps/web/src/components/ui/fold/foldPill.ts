import type { ExpandLayout } from './ExpandButton';

/**
 * The fold control's dashed pill, the one look for "Show all": the show
 * page's episode wall and every profile lane's foot. The outline gives the
 * control an edge where bare text would float under a list, and the dashes
 * say there is more behind it.
 */
export const FOLD_PILL_CLASS =
  'inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-white/22 border-dashed px-5.5 font-medium text-body-sm text-white/80 transition-colors hover:bg-white/6';

export const FOLD_PILL: ExpandLayout = { button: FOLD_PILL_CLASS, chevron: 15 };
