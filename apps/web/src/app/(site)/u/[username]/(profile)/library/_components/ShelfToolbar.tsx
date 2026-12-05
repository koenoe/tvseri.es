'use client';

import type {
  LibraryFilter,
  LibraryShelf,
  LibrarySort,
  WatchingFilter,
} from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import {
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useState,
} from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import {
  SMALL_INPUT,
  SMALL_INPUT_SLOT,
} from '@/components/ui/field/smallInput';
import {
  checkGlyph,
  closeGlyph,
  heartGlyph,
  searchGlyph,
  sparkleGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import IconSwap from '@/components/ui/icon/IconSwap';
import cn from '@/lib/cn';

import { SHELVES } from '@/lib/library/shelves';
import type { FindText } from '../_lib/useFindText';
import FilterChip from './FilterChip';
import SortMenu from './SortMenu';
import { FIELD, PILL, PILL_ON, SELECT_PILL } from './toolbarStyles';

/**
 * The phone's Find field folds in under the row: it takes the column's 12px
 * gap back and draws its own, so the fold's clip never cuts a negative margin
 */
const FIND_FOLD = '-mt-3 md:hidden';

const SELECT_MARK = { [SELECT_PILL]: '' };

export type ToolbarProps = Readonly<{
  shelf: LibraryShelf;
  /** Watching's filter: its sorts are the filter's */
  watchingFilter?: WatchingFilter | null;
  sort: LibrarySort;
  /** Find's text and its handlers (`useShelfNavigation`) */
  find: FindText;
  /** Visitor: the filter chips and their counts; null for the owner */
  filters: Readonly<{ new: number; shared: number }> | null;
  filter: LibraryFilter | null;
  /** Owner on a shelf with an action: Select ↔ Done */
  canSelect: boolean;
  selecting: boolean;
  onSort: (sort: LibrarySort) => void;
  onFilter: (filter: LibraryFilter | null) => void;
  onSelect: () => void;
  /** A row under the toolbar's (Watching's filters) */
  children?: ReactNode;
}>;

const FIND_SLOT = `${SMALL_INPUT_SLOT} h-5`;
const FIND_INPUT = `${SMALL_INPUT} [&::-webkit-search-cancel-button]:hidden`;

/**
 * A title prefix (`useFindText` asks for it); Escape clears it. The desktop row
 * and the phone's row share one text.
 */
function FindField({
  className,
  label,
  onChange,
  onClear,
  text,
}: Readonly<{
  className?: string;
  label: string;
  onChange: (text: string) => void;
  onClear: () => void;
  text: string;
}>) {
  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value),
    [onChange],
  );
  const keyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Escape' && text) {
        event.stopPropagation();
        onClear();
      }
    },
    [onClear, text],
  );
  const fieldClass = cn(FIELD, className);
  return (
    <label className={fieldClass}>
      {/* contrast-exempt: the search icon */}
      <Icon className="shrink-0 text-white/50" glyph={searchGlyph} size={16} />
      <span className={FIND_SLOT}>
        <input
          aria-label={label}
          className={FIND_INPUT}
          maxLength={100}
          onChange={change}
          onKeyDown={keyDown}
          placeholder={label}
          type="search"
          value={text}
        />
      </span>
    </label>
  );
}

/** A visitor's filter: New to you (green) or You both; pressed again, off */
function VisitorChip({
  count,
  filter,
  on,
  onFilter,
}: Readonly<{
  count: number;
  filter: LibraryFilter;
  on: boolean;
  onFilter: (filter: LibraryFilter | null) => void;
}>) {
  const fresh = filter === 'new';
  const toggle = useCallback(
    () => onFilter(on ? null : filter),
    [filter, on, onFilter],
  );
  return (
    <FilterChip
      count={count}
      glyph={fresh ? sparkleGlyph : heartGlyph}
      label={fresh ? 'New to you' : 'You both'}
      on={on}
      onPress={toggle}
      tone={fresh ? 'fresh' : 'plain'}
    />
  );
}

export default function ShelfToolbar({
  canSelect,
  children,
  filter,
  filters,
  onFilter,
  find,
  onSelect,
  onSort,
  selecting,
  shelf,
  sort,
  watchingFilter = null,
}: ToolbarProps) {
  const [finding, setFinding] = useState(find.text !== '');
  const findLabel = `Find in ${SHELVES[shelf].label}`;
  const toggleFinding = useCallback(() => setFinding((was) => !was), []);
  const findPillClass = cn(PILL, 'px-2.5 md:hidden', finding && PILL_ON);
  const findGlyph = finding ? closeGlyph : searchGlyph;
  const selectPillClass = cn(PILL, selecting && PILL_ON);
  const newOn = filter === 'new';
  const sharedOn = filter === 'shared';
  return (
    <div className="flex flex-col gap-3" ref={find.stopOnUnmount}>
      <div className="flex flex-wrap items-center gap-2.5">
        <SortMenu
          filter={watchingFilter}
          onSort={onSort}
          shelf={shelf}
          sort={sort}
        />
        <FindField
          className="max-md:hidden"
          label={findLabel}
          onChange={find.change}
          onClear={find.clear}
          text={find.text}
        />
        {filters ? (
          <>
            <VisitorChip
              count={filters.new}
              filter="new"
              on={newOn}
              onFilter={onFilter}
            />
            <VisitorChip
              count={filters.shared}
              filter="shared"
              on={sharedOn}
              onFilter={onFilter}
            />
          </>
        ) : null}
        <span className="flex-1" />
        <button
          aria-expanded={finding}
          aria-label={findLabel}
          className={findPillClass}
          onClick={toggleFinding}
          type="button"
        >
          <IconSwap glyph={findGlyph} size={16} />
        </button>
        {canSelect ? (
          <button
            {...SELECT_MARK}
            aria-pressed={selecting}
            className={selectPillClass}
            onClick={onSelect}
            type="button"
          >
            <Icon
              className="text-white/60 max-md:hidden"
              glyph={checkGlyph}
              size={16}
            />
            {selecting ? 'Done' : 'Select'}
          </button>
        ) : null}
      </div>
      <AnimatePresence initial={false}>
        {finding ? (
          <FoldPresence className={FIND_FOLD} key="find">
            <div className="pt-3">
              <FindField
                className="w-full"
                label={findLabel}
                onChange={find.change}
                onClear={find.clear}
                text={find.text}
              />
            </div>
          </FoldPresence>
        ) : null}
      </AnimatePresence>
      {children}
    </div>
  );
}
