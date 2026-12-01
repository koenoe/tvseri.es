import type { WatchingNow } from '@tvseri.es/schemas';

import RowDetail from '@/components/circle/RowDetail';
import { progressGlyph } from '@/components/ui/icon/glyphs';

/** "◔ Watching Frieren", or "Not watching anything right now" */
export default function WatchingLine({
  watching,
}: Readonly<{ watching: WatchingNow | null }>) {
  return watching ? (
    <RowDetail glyph={progressGlyph} tone="text-cyan">
      <span className="text-white/60">Watching</span>
      <span className="min-w-0 truncate">{watching.title}</span>
    </RowDetail>
  ) : (
    <RowDetail>
      <span className="truncate text-white/60">
        Not watching anything right now
      </span>
    </RowDetail>
  );
}
