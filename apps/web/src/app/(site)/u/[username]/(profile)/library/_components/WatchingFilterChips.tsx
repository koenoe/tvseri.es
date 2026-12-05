'use client';

import type { WatchingFilter } from '@tvseri.es/schemas';
import { useCallback, useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import { WATCHING_FILTER_CHIPS } from '@/lib/library/shelves';

import { persistShelvesHint } from '../_lib/shelvesHint';
import { type WatchingChip, watchingChips } from '../_lib/watchingChips';
import FilterChip from './FilterChip';
import { WATCHING_CHIP_ROW } from './toolbarStyles';

function Chip({
  active,
  chip,
  onFilter,
}: Readonly<{
  active: WatchingFilter | null;
  chip: WatchingChip;
  onFilter: (filter: WatchingFilter | null) => void;
}>) {
  const on = chip.filter === active;
  // pressed again, a filter goes back to All
  const press = useCallback(
    () => onFilter(on ? null : chip.filter),
    [chip.filter, on, onFilter],
  );
  const copy = WATCHING_FILTER_CHIPS[chip.filter ?? 'all'];
  return (
    <FilterChip
      count={chip.count}
      glyph={copy.glyph}
      label={copy.label}
      on={on}
      onPress={press}
    />
  );
}

/**
 * Writes the filter chips your Watching draws beside All into your shelves
 * hint, so the next first paint's ghost reserves the row as it is (a
 * browser store, so an effect). Yours only: the hint is for your own first
 * paint.
 */
function useRowHint(owner: boolean, chips: ReadonlyArray<WatchingChip>) {
  const drawn = chips.flatMap((chip) => chip.filter ?? []).join(' ');
  useEffect(() => {
    if (owner) {
      persistShelvesHint(readDisplayUsername(document.cookie), {
        watchingFilters: drawn ? (drawn.split(' ') as WatchingFilter[]) : [],
      });
    }
  }, [drawn, owner]);
}

/**
 * Watching's filters: All · Waiting to binge · Snoozed with their counts
 * (`watchingChips` says which show), in the URL (`?filter=`); nothing
 * without counts (an API before them) or with neither filter
 */
export default function WatchingFilterChips({
  active,
  counts,
  onFilter,
  owner = false,
}: Readonly<{
  active: WatchingFilter | null;
  counts: Readonly<Record<WatchingFilter | 'all', number>> | undefined;
  onFilter: (filter: WatchingFilter | null) => void;
  /** Your own Watching: its row goes into your shelves hint */
  owner?: boolean;
}>) {
  const chips = counts ? watchingChips(counts, active) : [];
  useRowHint(owner && counts !== undefined, chips);
  if (chips.length === 0) {
    return null;
  }
  return (
    <div
      aria-label="Filter Watching"
      className={WATCHING_CHIP_ROW}
      data-slot="watching-filters"
      role="group"
    >
      {chips.map((chip) => (
        <Chip
          active={active}
          chip={chip}
          key={chip.filter ?? 'all'}
          onFilter={onFilter}
        />
      ))}
    </div>
  );
}
