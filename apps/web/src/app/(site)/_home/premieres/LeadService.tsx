import type { CSSProperties } from 'react';

import { networkGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import NetworkWordmark from '@/components/ui/network/NetworkWordmark';
import type { TileWordmark } from '@/lib/discover/hubTileModel';

/**
 * On the words' line at the ticket's right edge. A ticket of 300 or narrower (a
 * 360 phone's) has no room for it beside "Season 12 premiere": its link still
 * says it.
 */
const SERVICE =
  'absolute top-3 right-4 flex h-6 max-w-21 items-center gap-1.5 text-meta text-white/80 @max-[301px]:hidden md:top-3.5 md:right-5 md:max-w-26 md:gap-2';

/**
 * Every wordmark covers the same area (`--ratio`): at one height a short, heavy
 * one (HBO) outweighed the words beside it. A square one stops at 17 (20 from
 * `md`); a chip goes round it.
 */
const WORDMARK =
  'h-[calc(var(--side)_/_sqrt(var(--ratio))_+_var(--chip))] w-auto max-w-16 object-center opacity-80 [--chip-pad:2px] [--side:21px] md:max-w-20 md:[--side:24px]';

/** The wordmark's box at 2× */
const HEIGHT_2X = 44;

/** The lead's service: its wordmark, white, or its name without one */
export default function LeadService({
  name,
  wordmark,
}: Readonly<{ name: string | undefined; wordmark: TileWordmark | null }>) {
  if (!name) {
    return null;
  }
  const ratio = wordmark?.ratio ?? 1;
  const markWidth = Math.round(HEIGHT_2X * ratio);
  const size = {
    '--chip': wordmark?.silhouette === false ? '4px' : '0px',
    '--ratio': Math.max(ratio, 1.5),
  } as CSSProperties;
  return (
    <span className={SERVICE} style={size}>
      <Icon className="shrink-0" glyph={networkGlyph} size={15} />
      {wordmark ? (
        <NetworkWordmark
          alt=""
          className={WORDMARK}
          height={HEIGHT_2X}
          silhouette={wordmark.silhouette}
          sizes="80px"
          src={wordmark.src}
          width={markWidth}
        />
      ) : (
        <span className="truncate">{name}</span>
      )}
    </span>
  );
}
