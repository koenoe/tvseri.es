import type { LibraryShelf } from '@tvseri.es/schemas';
import { FLAT } from '@/components/ui/ghost/ghosts';
import {
  checkGlyph,
  chevronDownGlyph,
  heartGlyph,
  searchGlyph,
  sortGlyph,
  sparkleGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import OwnerVisitor from '@/components/ui/viewer/OwnerVisitor';
import cn from '@/lib/cn';

import {
  SHELVES,
  sortLabel,
  sortsOf,
  WATCHING_FILTER_CHIPS,
} from '@/lib/library/shelves';
import { FIRST_PAGE } from './gridStyles';
import TileGhosts from './TileGhosts';
import { CHIP, FIELD, PILL, WATCHING_CHIP_ROW } from './toolbarStyles';

/** A control still to come: a flat shape its unseen label sizes */
const flat = (className: string) => cn(className, FLAT);

const CHIP_GHOST = flat(CHIP);
const PILL_GHOST = flat(PILL);
const SEARCH_GHOST = flat(cn(PILL, 'px-2.5 md:hidden'));
const FIELD_GHOST = flat(cn(FIELD, 'max-md:hidden'));
const FILTERS_GHOST = cn(WATCHING_CHIP_ROW, 'hidden');

/** A filter chip (`FilterChip`) still to come, its count unseen */
function ChipGhost({
  glyph,
  label,
}: Readonly<{ glyph: Glyph | ToggleGlyph; label: string }>) {
  return (
    <span className={CHIP_GHOST}>
      <Icon glyph={glyph} size={13} />
      {label}
      <span className="w-4" />
    </span>
  );
}

/**
 * Watching's filter row with the chips your Watching drew last
 * (`globals.css`: the shelves hint's `watching-waiting`,
 * `watching-snoozed`), so a phone's row wraps as it will; no box without
 * either
 */
const FiltersGhost = () => (
  <div className={FILTERS_GHOST} data-ghost-filters="">
    {(['all', 'waiting', 'snoozed'] as const).map((filter) => (
      <span
        className="contents"
        data-ghost-filter={filter === 'all' ? undefined : filter}
        key={filter}
      >
        <ChipGhost
          glyph={WATCHING_FILTER_CHIPS[filter].glyph}
          label={WATCHING_FILTER_CHIPS[filter].label}
        />
      </span>
    ))}
  </div>
);

/**
 * No real-looking controls in a skeleton: each control as a flat pill in its
 * own box, sized by its default label, unseen
 */
function ToolbarGhost({
  owner,
  shelf,
}: Readonly<{ owner: boolean; shelf: LibraryShelf }>) {
  const meta = SHELVES[shelf];
  const sort = sortsOf(shelf)[0] ?? 'az';
  const find = `Find in ${meta.label}`;
  return (
    <div
      className="flex flex-col gap-3 animate-ghost"
      data-placeholder="library-toolbar"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className={PILL_GHOST}>
          <Icon glyph={sortGlyph} size={16} />
          {sortLabel(shelf, sort)}
          <Icon glyph={chevronDownGlyph} size={16} />
        </span>
        <span className={FIELD_GHOST}>
          <Icon glyph={searchGlyph} size={16} />
          {find}
        </span>
        {owner ? null : (
          <>
            <ChipGhost glyph={sparkleGlyph} label="New to you" />
            <ChipGhost glyph={heartGlyph} label="You both" />
          </>
        )}
        <span className="flex-1" />
        <span className={SEARCH_GHOST}>
          <Icon glyph={searchGlyph} size={16} />
        </span>
        {owner && meta.action ? (
          <span className={PILL_GHOST}>
            <Icon className="max-md:hidden" glyph={checkGlyph} size={16} />
            Select
          </span>
        ) : null}
      </div>
      {owner && shelf === 'watching' ? <FiltersGhost /> : null}
    </div>
  );
}

/**
 * A shelf before the session's read lands: the toolbar
 * at its default label (yours with Select, someone else's with the filter
 * chips, chosen before paint; your Watching's filter row where your last
 * visit drew it) and 24 ghost tiles in the real grid.
 */
export default function ShelfSkeleton({
  shelf,
}: Readonly<{ shelf: LibraryShelf }>) {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col gap-5 md:gap-7"
      data-placeholder="library-shelf"
      inert
    >
      <OwnerVisitor
        owner={<ToolbarGhost owner shelf={shelf} />}
        visitor={<ToolbarGhost owner={false} shelf={shelf} />}
      />
      <TileGhosts count={FIRST_PAGE} placeholder="library-grid" shelf={shelf} />
    </div>
  );
}
