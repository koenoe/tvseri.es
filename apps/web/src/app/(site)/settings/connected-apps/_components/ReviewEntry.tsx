import type { ReactNode } from 'react';

import ExpandChevron from '@/components/ui/icon/ExpandChevron';
import { skipLabel } from '@/lib/connections/review/words';
import { ITEM_COUNT, PROBLEM_ITEM_WORDS } from '@/lib/import/problemWords';

const ROW =
  'grid grid-cols-[minmax(0,1fr)_auto_auto] items-center min-h-13 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]';
/** Skip and Skip all: words alone, as they undo nothing */
export const SKIP =
  'h-11 cursor-pointer pl-3 text-right text-meta font-medium text-white/85 hover:text-white';

/**
 * One line of the review list: what it is, what settles it (`action`, or
 * the options the line opens under itself), and Skip
 */
export default function ReviewEntry({
  action = null,
  children = null,
  itemKey,
  line,
  onSkip,
  title,
}: Readonly<{
  action?: ReactNode;
  /** Under the line: its options while it's picked */
  children?: ReactNode;
  itemKey: string;
  line: ReactNode;
  onSkip: () => void;
  /** As Skip names it: "Skip: Top Boy" */
  title: string;
}>) {
  const label = skipLabel(title);
  return (
    <div className={ROW} data-problem-item="" data-problem-key={itemKey}>
      {line}
      {action}
      <button
        aria-label={label}
        className={SKIP}
        onClick={onSkip}
        type="button"
      >
        {PROBLEM_ITEM_WORDS.skip}
      </button>
      {children ? <div className="col-span-full pb-3">{children}</div> : null}
    </div>
  );
}

/** A line that opens its options: the title, how many entries it stands for */
export function ReviewPickLine({
  count,
  onPress,
  open,
  title,
}: Readonly<{
  count: number;
  onPress: () => void;
  open: boolean;
  title: string;
}>) {
  return (
    <button
      aria-expanded={open}
      className="col-span-2 flex min-h-13 min-w-0 cursor-pointer items-center gap-2 text-left text-[15px]/5 font-medium"
      onClick={onPress}
      type="button"
    >
      <span className="truncate">{title}</span>
      {count > 1 ? (
        <span className="flex-none text-meta font-normal text-white/80 tabular-nums">
          {ITEM_COUNT.entries(count)}
        </span>
      ) : null}
      <ExpandChevron className="ml-auto text-white/80" open={open} size={16} />
    </button>
  );
}
