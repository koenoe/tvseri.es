'use client';

import type { IconSize } from '@/components/ui/icon/types';
import showPath, { historySheetHref } from '@/lib/routing/showPath';

import { LazyTileRemote } from './LazyRemote';
import type { SeasonSectionProps } from './SeasonSection';

/**
 * The ⋯ on an in-progress show's row or card: the tile Remote, loaded on first
 * intent.
 */
export default function RowRemote({
  binge,
  className,
  iconSize,
  mayWait,
  season,
  seriesId,
  slug,
  title,
}: SeasonSectionProps &
  Readonly<{
    className?: string;
    /** The ⋯ glyph, 20 by default; Home's Up next card draws 22 */
    iconSize?: IconSize;
    /** The season the history sheet opens on */
    season?: number;
    seriesId: number;
    slug: string;
    title: string;
  }>) {
  const base = showPath(seriesId, slug);
  // Specials (season 0) open the sheet without a season
  const historyHref = historySheetHref(base, season || undefined);
  return (
    <LazyTileRemote
      binge={binge}
      className={className}
      historyHref={historyHref}
      iconSize={iconSize}
      mayWait={mayWait}
      seriesId={seriesId}
      seriesName={title}
    />
  );
}
