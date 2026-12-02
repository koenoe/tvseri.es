import { bingeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';

import { COUNT_BADGE, HELD, LEGEND, MARK_FILL } from './calendarStyles';

const ITEM = 'inline-flex items-center gap-1.5';

/** 10px beside the posters, 8px as the phone's dots */
const DOT = 'size-2.5 rounded-full max-md:size-2';
const PREMIERE = cn(DOT, MARK_FILL.premiere);
const FINALE = cn(DOT, MARK_FILL.finale);
const COUNT_ITEM = cn(ITEM, 'max-md:hidden');
const HELD_SWATCH = cn(DOT, 'bg-white/50', HELD);

/**
 * Under the month: what the pink dot, the cyan ring and ×N (desktop) say;
 * in a month with held episodes, what their grey says (`held`)
 */
export default function Legend({ held = false }: Readonly<{ held?: boolean }>) {
  return (
    <div className={LEGEND}>
      <span className={ITEM}>
        <span className={PREMIERE} />
        Premiere
      </span>
      <span className={ITEM}>
        <span className={FINALE} />
        Finale
      </span>
      <span className={COUNT_ITEM}>
        <span className={COUNT_BADGE}>×N</span>· episodes that day
      </span>
      {held ? (
        <span className={ITEM}>
          <span className={HELD_SWATCH} />
          <Icon glyph={bingeGlyph} size={13} />
          Waiting for the full season
        </span>
      ) : null}
    </div>
  );
}
