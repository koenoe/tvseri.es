import Link from 'next/link';

import type { Glyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

import type { HubTileView } from '../../_data/hubTileModel';
import HubTileBody from './HubTileBody';
import type { DeckSize } from './TileDeck';
import { type HubTileSize, hubTileStyles } from './tileStyles';

/**
 * A hub tile: a link to the page it names (a landing, or an index for
 * its "All" tile), at the size its place gives it (`className` sets its
 * height or grid cell). Its name is its text: the name (or the wordmark's
 * alt) and its count, so a screen reader hears both
 */
export default function HubTile({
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
  size: HubTileSize;
  tile: HubTileView;
}>) {
  const calm = tile.look.kind === 'calm';
  const linkClass = cn(hubTileStyles({ calm }), className);
  return (
    <Link className={linkClass} href={tile.href}>
      <HubTileBody
        calmGlyph={calmGlyph}
        deck={deck}
        loading={loading}
        size={size}
        tile={tile}
      />
    </Link>
  );
}
