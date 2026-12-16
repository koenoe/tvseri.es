'use client';

import type { WatchingFilter } from '@tvseri.es/schemas';
import {
  lazy,
  type MouseEvent,
  Suspense,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import Icon from '@/components/ui/icon/Icon';
import { WATCHING_STATUS } from '@/lib/library/shelves';
import { isPlainClick } from '@/lib/navigation/isPlainClick';

import PickPill from '../../_components/pick/PickPill';
import type { PickOption } from '../../_components/pick/PickRows';
import { type WatchingStatusRow, watchingStatus } from '../_lib/watchingStatus';
import { WATCHING_STATUS_SLOT } from './WatchingStatusSlot';

type Counts = Readonly<Record<WatchingFilter | 'all', number>>;

// Loaded on the first open (only ever rendered in the browser, so React's
// own lazy): statically, the sheet's dialog in the Library's bundle
// reshuffled the shared chunks and added 14-18 kB to every route's first
// load (the page-weight ratchet)
const WatchingStatusSheet = lazy(() => import('./WatchingStatusSheet'));

/**
 * The title row's slot (`WatchingStatusSlot`), once this shelf is on the
 * page: it lives in the header, outside this tree, so it is found after the
 * commit
 */
function useStatusSlot() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setSlot(document.getElementById(WATCHING_STATUS_SLOT));
  }, []);
  return slot;
}

/** A row's link, icon, label and what it reads out */
function toOption(
  row: WatchingStatusRow,
  hrefOf: (filter: WatchingFilter | null) => string,
): PickOption {
  const copy = WATCHING_STATUS[row.filter ?? 'all'];
  return {
    count: row.count,
    href: hrefOf(row.filter),
    icon: <Icon glyph={copy.glyph} size={16} />,
    key: row.filter ?? '',
    label: copy.label,
    name: `${copy.label}, ${row.count} series`,
  };
}

/**
 * Watching's Status (History's Came from: `PickPill`, then its sheet): a
 * pill at the title row's end (rendered into its slot, so the grid's
 * navigation keeps it), white while a filter is picked, opening All ·
 * Waiting to binge · Snoozed with their counts (`watchingStatus` says
 * which). The pick is in the URL (`?filter=`): each row links there, and a
 * plain press goes through `onFilter` (the toolbar's transition). Nothing
 * without counts (every shelf but Watching) or with neither filter.
 */
export default function WatchingStatus({
  active,
  counts,
  hrefOf,
  onFilter,
}: Readonly<{
  active: WatchingFilter | null;
  counts: Counts | undefined;
  /** The shelf's URL with this filter */
  hrefOf: (filter: WatchingFilter | null) => string;
  onFilter: (filter: WatchingFilter | null) => void;
}>) {
  const rows = counts ? watchingStatus(counts, active) : [];
  const slot = useStatusSlot();
  const [open, setOpen] = useState(false);
  // mounted from the first open on, so it can close with its motion
  const [opened, setOpened] = useState(false);
  const openSheet = useCallback(() => {
    setOpened(true);
    setOpen(true);
  }, []);
  const pick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>, key: string) => {
      if (!isPlainClick(event)) {
        return;
      }
      event.preventDefault();
      setOpen(false);
      const filter = key === '' ? null : (key as WatchingFilter);
      if (filter !== active) {
        onFilter(filter);
      }
    },
    [active, onFilter],
  );
  if (rows.length === 0 || !slot) {
    return null;
  }
  const options = rows.map((row) => toOption(row, hrefOf));
  const name = active ? `Status: ${WATCHING_STATUS[active].label}` : undefined;
  return createPortal(
    <>
      <PickPill
        label="Status"
        name={name}
        onOpen={openSheet}
        picked={active !== null}
      />
      {opened ? (
        <Suspense fallback={null}>
          <WatchingStatusSheet
            active={active ?? ''}
            onOpenChange={setOpen}
            onPick={pick}
            open={open}
            options={options}
          />
        </Suspense>
      ) : null}
    </>,
    slot,
  );
}
