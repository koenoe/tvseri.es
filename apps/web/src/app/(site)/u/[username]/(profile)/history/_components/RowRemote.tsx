'use client';

import { LazyShowRemote } from '@/components/remote/LazyRemote';
import type { DiaryRow } from '@/lib/profile/diary';
import showPath, { historySheetHref } from '@/lib/routing/showPath';

/**
 * The owner's ⋯ on a row: the ⋯ alone until a pointer or focus reaches it
 * (`LazyShowRemote`).
 */
export default function RowRemote({ row }: Readonly<{ row: DiaryRow }>) {
  const historyHref = historySheetHref(
    showPath(row.seriesId, row.slug),
    row.season,
  );
  return (
    <LazyShowRemote
      hasAired
      historyHref={historyHref}
      seriesId={row.seriesId}
      seriesName={row.show}
      size={32}
    />
  );
}
