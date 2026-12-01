import Link from 'next/link';

import type { Glyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

import type { LensTileView } from '../../_data/lensModel';
import type { DeckSize } from './LensDeck';
import LensTileBody from './LensTileBody';
import { type LensTileSize, lensTileStyles } from './tileStyles';

/**
 * A lens tile: a link to the page it names (a landing, or an index for
 * its "All" tile), at the size its place gives it (`className` sets its
 * height or grid cell). Its name is its text: the name (or the wordmark's
 * alt) and its count, so a screen reader hears both
 */
export default function LensTile({
  calmGlyph,
  className,
  deck,
  loading = 'lazy',
  size,
  tile,
}: Readonly<{
  calmGlyph: Glyph;
  className?: string;
  deck?: DeckSize;
  /** the first section's tiles are above the fold on a hard load */
  loading?: 'eager' | 'lazy';
  size: LensTileSize;
  tile: LensTileView;
}>) {
  const calm = tile.look.kind === 'calm';
  const linkClass = cn(lensTileStyles({ calm }), className);
  return (
    <Link className={linkClass} href={tile.href}>
      <LensTileBody
        calmGlyph={calmGlyph}
        deck={deck}
        loading={loading}
        size={size}
        tile={tile}
      />
    </Link>
  );
}
