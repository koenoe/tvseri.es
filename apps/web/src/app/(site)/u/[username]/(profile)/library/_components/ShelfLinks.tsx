'use client';

import type { LibraryCounts, LibraryShelf } from '@tvseri.es/schemas';
import { LIBRARY_SHELVES } from '@tvseri.es/schemas';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, useRef } from 'react';
import { FILL_BEFORE } from '@/components/motion/fillBefore';
import { useLinkGlide } from '@/components/motion/fillGlide';
import RollingCount from '@/components/motion/RollingCount';
import { usePillGlide } from '@/components/motion/usePillGlide';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { SHELVES } from '@/lib/library/shelves';
import useHydratedKey from '@/lib/navigation/useHydratedKey';
import { libraryPath } from '@/lib/routing/profilePath';
import { useShelfCounts } from '../../_lib/shelfCounts';
import { NavRule, ROW, ShelvesHeading } from './shelfNavParts';
import { SHELF_CHIP } from './toolbarStyles';

type Props = Readonly<{
  counts: LibraryCounts | null;
  /** `/library`'s shelf: active there */
  defaultShelf: LibraryShelf;
  username: string;
}>;

/** Shelves left out at 0: an empty one says nothing worth saying */
const HIDDEN_AT_ZERO: ReadonlyArray<LibraryShelf> = ['stopped', 'snoozed'];

/**
 * The shelves every viewer sees, the one on screen always (it stays,
 * highlighted, when its last series leaves): Stopped and Snoozed not at 0,
 * and Up to date only when counted (an API from before it doesn't)
 */
function shelvesFor(counts: LibraryCounts | null, active: LibraryShelf) {
  return LIBRARY_SHELVES.filter((shelf) => {
    if (active === shelf) {
      return true;
    }
    if (HIDDEN_AT_ZERO.includes(shelf)) {
      return (counts?.[shelf] ?? 0) > 0;
    }
    return shelf !== 'up-to-date' || counts?.[shelf] !== undefined;
  });
}

function useActiveShelf(defaultShelf: LibraryShelf): LibraryShelf {
  const pathname = usePathname();
  const last = pathname.split('/').at(-1);
  return LIBRARY_SHELVES.find((shelf) => shelf === last) ?? defaultShelf;
}

/**
 * The sidebar's shelf navigator: "Shelves · a series can
 * sit on two", a row per shelf with its count, a rule before All series. A
 * shelf at 0 is dimmed and not a link. Counts follow this page's changes,
 * rolling to their new value; a row's name keeps the number.
 */
export function ShelfNav({ counts, defaultShelf, username }: Props) {
  const live = useShelfCounts(username, counts);
  const active = useActiveShelf(defaultShelf);
  const nav = useRef<HTMLElement>(null);
  const onPick = usePillGlide(nav, active);
  const hydrated = useHydratedKey();
  return (
    <nav aria-label="Shelves" className="flex flex-col gap-0.5" ref={nav}>
      <ShelvesHeading />
      <Fragment key={hydrated}>
        {shelvesFor(live, active).map((shelf) => {
          const isActive = shelf === active;
          const count = live?.[shelf] ?? null;
          return (
            <Fragment key={shelf}>
              {shelf === 'all' ? <NavRule /> : null}
              <ShelfRow
                active={isActive}
                count={count}
                onPick={onPick}
                shelf={shelf}
                username={username}
              />
            </Fragment>
          );
        })}
      </Fragment>
    </nav>
  );
}

// contrast-exempt: an empty shelf (disabled, not a link)
const EMPTY_ROW = cn(ROW, 'text-white/40');

function ShelfRow({
  active,
  count,
  onPick,
  shelf,
  username,
}: Readonly<{
  active: boolean;
  count: number | null;
  onPick: () => void;
  shelf: LibraryShelf;
  username: string;
}>) {
  const meta = SHELVES[shelf];
  const empty = count === 0 && !active;
  const iconClass = cn('relative', active ? 'text-white' : 'text-white/60');
  const countClass = cn(
    'relative ml-auto tabular-nums',
    active ? 'text-white' : 'text-white/60',
  );
  const content = (
    <>
      {active ? (
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-8 bg-white/10"
          data-pill
        />
      ) : null}
      <Icon className={iconClass} glyph={meta.glyph} size={16} />
      <span className="relative">{meta.label}</span>
      <span className={countClass}>
        {count === null ? null : <RollingCount value={count} />}
      </span>
    </>
  );
  if (empty) {
    return <span className={EMPTY_ROW}>{content}</span>;
  }
  const href = libraryPath(username, shelf);
  const rowClass = cn(
    ROW,
    active
      ? 'text-white'
      : 'text-white/80 transition-colors hover:bg-white/5 hover:text-white',
  );
  return (
    <Link
      aria-current={active ? 'page' : undefined}
      className={rowClass}
      href={href}
      onClick={onPick}
    >
      {content}
    </Link>
  );
}

// contrast-exempt: an empty shelf chip (disabled, not a link)
const EMPTY_CHIP = cn(SHELF_CHIP, 'bg-white/6 text-white/35');

/**
 * The phone's shelves: one row of chips under the
 * tabs, scrolling sideways; the active one white, one at 0 dimmed and not a
 * link. The white fill glides from the open shelf to the one pressed, as
 * the desktop's highlight does (`useLinkGlide`). The rail's 6px padding, taken back by its margin, holds the chips'
 * reach (a scroller clips what overflows it).
 */
export function ShelfChips({ counts, defaultShelf, username }: Props) {
  const live = useShelfCounts(username, counts);
  const active = useActiveShelf(defaultShelf);
  const rail = useRef<HTMLElement>(null);
  const onPress = useLinkGlide(() => rail.current, active);
  const hydrated = useHydratedKey();
  return (
    <nav
      aria-label="Shelves"
      className="-mx-gutter -my-1.5 flex gap-2 overflow-x-auto px-gutter py-1.5 [scrollbar-width:none]"
      ref={rail}
    >
      <Fragment key={hydrated}>
        {shelvesFor(live, active).map((shelf) => {
          const count = live?.[shelf] ?? null;
          const on = shelf === active;
          const chipCountClass = cn(
            'tabular-nums transition-colors duration-150 ease-out',
            on ? 'text-[rgb(23_23_23/0.6)]' : 'text-white/60',
          );
          const label = (
            <>
              {SHELVES[shelf].chip}
              <span className={chipCountClass}>
                {count === null ? null : <RollingCount value={count} />}
              </span>
            </>
          );
          if (count === 0 && !on) {
            return (
              <span className={EMPTY_CHIP} key={shelf}>
                {label}
              </span>
            );
          }
          const href = libraryPath(username, shelf);
          const chipClass = cn(
            SHELF_CHIP,
            FILL_BEFORE,
            'bg-white/6',
            on ? 'text-ink before:bg-white' : 'text-white/80',
          );
          return (
            <Link
              aria-current={on ? 'page' : undefined}
              className={chipClass}
              href={href}
              key={shelf}
              onClick={onPress}
            >
              {label}
            </Link>
          );
        })}
      </Fragment>
    </nav>
  );
}
