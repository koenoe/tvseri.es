'use client';

import type { LibraryIds } from '@tvseri.es/schemas';
import { memo, useCallback, useMemo, useState } from 'react';

import { useLibrarySelect } from '@/lib/marking/hooks';
import { isNewToViewer } from '@/lib/marking/librarySets';
import { useMarkingStoreApi } from '@/lib/marking/MarkingProvider';
import type { DiaryMonth, DiaryRow as Row } from '@/lib/profile/diary';
import WatchlistAdd from '../../_components/blocks/WatchlistAdd';
import type { NewAtOpen } from '../_lib/newAtOpen';
import DiaryRow from './DiaryRow';
import { RowNewTag } from './RowActions';
import RowRemote from './RowRemote';

/** The owner's row with its ⋯: the ⋯'s element is made inside the memo, once per row */
const OwnerRow = memo(function OwnerRow({ row }: Readonly<{ row: Row }>) {
  return <DiaryRow action={<RowRemote row={row} />} owner row={row} />;
});
OwnerRow.displayName = 'OwnerRow';

/** A visitor's row: "New to you" and + on the first row of a show new to them */
const VisitorRow = memo(function VisitorRow({
  isNew,
  row,
}: Readonly<{ isNew: boolean; row: Row }>) {
  if (!isNew) {
    return <DiaryRow row={row} />;
  }
  return (
    <DiaryRow
      action={<WatchlistAdd seriesId={row.seriesId} title={row.show} />}
      row={row}
      tag={<RowNewTag />}
    />
  );
});
VisitorRow.displayName = 'VisitorRow';

type NewRows = ReadonlyMap<string, ReadonlySet<string>>;

/** New to the viewer: the server's answer for its shows, the library's for the rest */
type IsNew = (seriesId: number) => boolean;

const NONE: NewRows = new Map();

const READY = () => true;

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((key) => b.has(key));

/**
 * The first (newest) row of each show new to the viewer, per month. A
 * month's set keeps its object while its rows don't change, so a page
 * landing below re-renders no month above it.
 */
function createNewRows() {
  let before: NewRows = NONE;
  return (months: ReadonlyArray<DiaryMonth>, isNew: IsNew): NewRows => {
    before = newRowsByMonth(months, isNew, before);
    return before;
  };
}

function newRowsByMonth(
  months: ReadonlyArray<DiaryMonth>,
  isNew: IsNew,
  before: NewRows,
): NewRows {
  const result = new Map<string, ReadonlySet<string>>();
  const seen = new Set<number>();
  for (const month of months) {
    const keys = new Set<string>();
    for (const day of month.days) {
      for (const row of day.rows) {
        if (!seen.has(row.seriesId)) {
          seen.add(row.seriesId);
          if (isNew(row.seriesId)) {
            keys.add(row.key);
          }
        }
      }
    }
    const was = before.get(month.key);
    result.set(month.key, was && sameSet(was, keys) ? was : keys);
  }
  return result;
}

function isNewOf(
  newAtOpen: NewAtOpen | null,
  ids: LibraryIds | null,
): IsNew | null {
  if (!newAtOpen) {
    return ids ? (seriesId) => isNewToViewer(ids, seriesId) : null;
  }
  const shown = new Set(newAtOpen.shown);
  const fresh = new Set(newAtOpen.fresh);
  return (seriesId) =>
    shown.has(seriesId)
      ? fresh.has(seriesId)
      : ids !== null && isNewToViewer(ids, seriesId);
}

/**
 * Each row's extras: the owner's ⋯ (the Remote), or for a visitor "New to
 * you" and + on the first (newest) row of each show new to them (as the
 * page opened: + then shows a check while the show is on their watchlist).
 * The first page's answer comes from the server (`newAtOpen`), later
 * pages' from the library once it is known. `renderRow` changes only with
 * `owner`: months a page did not touch skip their render.
 */
export default function useRowRenderer(
  owner: boolean,
  months: ReadonlyArray<DiaryMonth>,
  newAtOpen: NewAtOpen | null = null,
) {
  // Only the moment the library is known re-renders the diary (the ids are
  // read once, then kept): a mark or a + later changes nothing here
  const ready = useLibrarySelect(READY, false);
  const store = useMarkingStoreApi();
  // What was new when the page opened stays new: a + pressed keeps its row
  // (a check), instead of vanishing under the pointer
  const [ids, setIds] = useState<LibraryIds | null>(null);
  if (!owner && ready && !ids) {
    const { library } = store.getState();
    if (library.status === 'ready') {
      setIds(library.ids);
    }
  }
  const [newRowsOf] = useState(createNewRows);
  const isNew = useMemo(
    () => (owner ? null : isNewOf(newAtOpen, ids)),
    [ids, newAtOpen, owner],
  );
  const newRows = useMemo(
    () => (isNew ? newRowsOf(months, isNew) : NONE),
    [isNew, months, newRowsOf],
  );

  const renderRow = useCallback(
    (row: Row, isNew: boolean) =>
      owner ? (
        <OwnerRow key={row.key} row={row} />
      ) : (
        <VisitorRow isNew={isNew} key={row.key} row={row} />
      ),
    [owner],
  );
  return { newRows, renderRow } as const;
}
