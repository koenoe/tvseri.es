'use client';

import type { WatchSource } from '@tvseri.es/schemas';
import { formatGrouped, plural } from '@tvseri.es/utils';
import { AnimatePresence } from 'motion/react';
import { type MouseEvent, memo, useCallback, useId } from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import useMaxFeatures from '@/components/motion/useMaxFeatures';
import { chevronRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { keepInView, scrollParent } from '@/lib/dom/keepInView';

import type { MonthKey, JumpYear as Year } from '@/lib/profile/diary';
import JumpMonthLink from './JumpMonthLink';
import { JUMP_MONTHS, JUMP_YEAR } from './jumpStyles';

/**
 * While a year the viewer opened folds open, its scroll box (the sidebar's,
 * the sheet's) follows the months into view, the box alone. Opened at the
 * box's foot they would fold out of sight, and the box's scroll would be
 * wherever the fold shutting above (faster than this one opens) clamped it.
 * A ref callback on the year's row: its list item is the year's whole part.
 */
const followMonths = (row: HTMLButtonElement | null) => {
  // null: React detaching a row this skipped (no box to follow in)
  const part = row?.parentElement ?? null;
  const box = part ? scrollParent(part) : null;
  if (!part || !box) {
    return;
  }
  const observer = new ResizeObserver(() => keepInView(box, part));
  observer.observe(part);
  return () => observer.disconnect();
};

const YEAR_ROW = `group/year ${JUMP_YEAR} text-body-sm max-lg:text-body font-medium text-white/80 transition-colors hover:bg-white/5 aria-expanded:font-semibold aria-expanded:text-white`;

/**
 * A year in Jump to and, open, its months. Once the viewer has opened a year
 * the months fold open and shut (`FoldPresence`); before that (the first
 * paint, the scroll opening the reading month's year) and until Motion's
 * features are in (the list sits in a `MaxMotion`), they show and go at
 * once. Memoised: `active` is the reading month only for its own year, so a
 * scroll re-renders one or two years.
 */
function JumpYear({
  active,
  animate,
  basePath,
  from = null,
  onPick,
  onToggle,
  open,
  reveal = false,
  year,
}: Readonly<{
  active: MonthKey | null;
  /** Fold the months open and shut (the viewer has opened a year) */
  animate: boolean;
  basePath: string;
  from?: WatchSource | null;
  onPick: (event: MouseEvent<HTMLAnchorElement>) => void;
  onToggle: (year: number) => void;
  open: boolean;
  /** The viewer opened it: its months fold into the scroll box's view */
  reveal?: boolean;
  year: Year;
}>) {
  const monthsId = useId();
  const hasMonths = year.months.length > 0;
  // without its renderer a fold would sit shut
  const live = useMaxFeatures() !== null;
  const folds = animate && live;
  const toggle = useCallback(() => onToggle(year.year), [onToggle, year.year]);
  const yearLabel = `${year.year}, ${plural(year.episodes, 'episode')}`;
  const follow = reveal && open ? followMonths : undefined;
  // the list item is the list's (`YearsFold`, or `JumpList`'s own list)
  return (
    <>
      <button
        aria-controls={hasMonths ? monthsId : undefined}
        aria-expanded={hasMonths ? open : undefined}
        aria-label={yearLabel}
        className={YEAR_ROW}
        onClick={toggle}
        ref={follow}
        type="button"
      >
        <Icon
          // contrast-exempt: the chevron icon
          className="text-white/50 transition-transform duration-200 ease-[cubic-bezier(.2,.8,.2,1)] group-aria-expanded/year:rotate-90"
          glyph={chevronRightGlyph}
          size={16}
        />
        {year.year}
        <span className="ml-auto text-meta font-normal tabular-nums text-white/60 max-lg:text-body-sm">
          {formatGrouped(year.episodes)}
        </span>
      </button>
      <AnimatePresence custom={folds} initial={false}>
        {open && hasMonths ? (
          <FoldPresence appear={folds} key="months" whenAsked>
            <ul className={JUMP_MONTHS} id={monthsId}>
              {year.months.map((month) => {
                const on = month.key === active;
                return (
                  <JumpMonthLink
                    basePath={basePath}
                    from={from}
                    key={month.key}
                    month={month}
                    on={on}
                    onPick={onPick}
                  />
                );
              })}
            </ul>
          </FoldPresence>
        ) : null}
      </AnimatePresence>
    </>
  );
}

const MemoJumpYear = memo(JumpYear);
MemoJumpYear.displayName = 'JumpYear';

export default MemoJumpYear;
