import { LIBRARY_SHELVES, type LibraryShelf } from '@tvseri.es/schemas';
import { Fragment, type ReactNode } from 'react';

import { FLAT, PULSE } from '@/components/ui/ghost/ghosts';
import Icon from '@/components/ui/icon/Icon';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import OwnerVisitor from '@/components/ui/viewer/OwnerVisitor';
import cn from '@/lib/cn';
import { SHELVES } from '@/lib/library/shelves';
import { isOptional } from '../_lib/shelfRows';
import { NavRule, ROW } from './shelfNavParts';

import { SHELF_CHIP } from './toolbarStyles';

/**
 * Every shelf, yours and someone else's (`OwnerVisitor` picks before the
 * first paint). The ones left out at 0 (`data-ghost-shelf`) show as
 * `globals.css` says: the shelf on screen always, as the nav draws it at
 * any count (its route's `ShelfRouteMarker`); else yours keeps Stopped
 * (the more common case) and everyone leaves out Snoozed (a few months at
 * most).
 */
function GhostShelves({
  children,
}: Readonly<{ children: (shelf: LibraryShelf) => ReactNode }>) {
  const shelves = LIBRARY_SHELVES.map((shelf) =>
    isOptional(shelf) ? (
      <span className="contents" data-ghost-shelf={shelf} key={shelf}>
        {children(shelf)}
      </span>
    ) : (
      <Fragment key={shelf}>{children(shelf)}</Fragment>
    ),
  );
  return <OwnerVisitor owner={shelves} visitor={shelves} />;
}

/** A shelf's count still to come */
const COUNT_GHOST = cn('ml-auto h-3 w-6 rounded-4', GHOST_FILL, PULSE);

const GHOST_ROW_CLASS = cn(ROW, 'text-white/80');

const navRow = (shelf: LibraryShelf) => (
  <>
    {shelf === 'all' ? <NavRule /> : null}
    <span className={GHOST_ROW_CLASS}>
      <Icon className="text-white/60" glyph={SHELVES[shelf].glyph} size={16} />
      {SHELVES[shelf].label}
      <span className={COUNT_GHOST} />
    </span>
  </>
);

/** The nav's rows before the counts land, with ghost counts */
export function NavGhostRows() {
  return <GhostShelves>{navRow}</GhostShelves>;
}

/** A shelf chip as a flat pill sized by its unseen label and count (no real-looking controls in a skeleton) */
const CHIP_GHOST = cn(SHELF_CHIP, FLAT);

const chip = (shelf: LibraryShelf) => (
  <span className={CHIP_GHOST}>
    {SHELVES[shelf].chip}
    <span className="w-5" />
  </span>
);

/** The phone's shelf chips before the counts land */
export function ChipGhosts() {
  return <GhostShelves>{chip}</GhostShelves>;
}

/**
 * The shelf this route shows, for its ghosts (`data-ghost-shelf`): static,
 * so in the shell. Before hydration the document holds only this page's.
 */
export function ShelfRouteMarker({ shelf }: Readonly<{ shelf: LibraryShelf }>) {
  return <span data-shelf-route={shelf} hidden />;
}
