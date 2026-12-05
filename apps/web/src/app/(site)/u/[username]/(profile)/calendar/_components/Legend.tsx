import { bingeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';

import {
  COUNT_BADGE,
  HELD_BADGE,
  HELD_MARK,
  LEGEND,
  MARK_FILL,
} from './calendarStyles';

const ITEM = 'inline-flex items-center gap-1.5';

/** 10px beside the posters, 8px as the phone's dots */
const DOT = 'size-2.5 rounded-full max-md:size-2';
const PREMIERE = cn(DOT, MARK_FILL.premiere);
const FINALE = cn(DOT, MARK_FILL.finale);
const COUNT_ITEM = cn(ITEM, 'max-md:hidden');
/** Desktop draws the held glyph, as its posters do; a phone its hollow ring */
const HELD_ITEM = cn(ITEM, 'max-md:hidden');
const HELD_DOT_ITEM = cn(ITEM, 'md:hidden');
const HELD_SWATCH = cn(DOT, HELD_MARK);

/**
 * Under the month: what the pink dot, the cyan ring and ×N (desktop) say;
 * in a month with held episodes, what their grey says (`held`): with the
 * binge glyph on desktop, the hollow ring on a phone, as each grid draws it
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
        <>
          <span className={HELD_ITEM}>
            <span className={HELD_BADGE}>
              <Icon glyph={bingeGlyph} size={11} />
            </span>
            Grey · waiting for the full season
          </span>
          {/* one word: the phone's line has no room for more beside
              Premiere and Finale, and a second line would grow the month
              past its placeholder */}
          <span className={HELD_DOT_ITEM}>
            <span className={HELD_SWATCH} />
            Waiting<span className="sr-only"> for the full season</span>
          </span>
        </>
      ) : null}
    </div>
  );
}
