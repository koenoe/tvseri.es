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

/** Centred in its box, 2px down: a wordmark stands on the words' baseline */
const WORDMARK =
  'h-4.75 w-auto max-w-16 translate-y-0.5 object-center opacity-80 [--chip-pad:2px] md:h-5.5 md:max-w-20';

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
  const markWidth = Math.round(HEIGHT_2X * (wordmark?.ratio ?? 0));
  return (
    <span className={SERVICE}>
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
