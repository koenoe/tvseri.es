import type { CSSProperties } from 'react';
import WatchlistToggleGhost from '@/components/marking/WatchlistToggleGhost';
import {
  ROLL_GLYPH,
  ROLL_LABEL,
  ROLL_WIDTH,
} from '@/components/ui/button/roll';
import {
  ButtonFace,
  FLAT,
  PULSE,
  TextLine,
} from '@/components/ui/ghost/ghosts';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import cn from '@/lib/cn';
import { restPose } from './deck';
import {
  DECK_BOX,
  DECK_CARD,
  DECK_FRAME,
  PICK_BODY,
  PICK_PANEL,
  RESULT,
  RESULT_ACTIONS,
  RESULT_TITLE,
  RESULT_WHY,
} from './layout';
import styles from './pick.module.css';

const DECK_SIZE = 7;

const FAN = Array.from({ length: DECK_SIZE }, (_, k) => {
  const pose = restPose(0, k, DECK_SIZE);
  const style: CSSProperties = {
    transform: pose.transform,
    zIndex: pose.zIndex,
  };
  const className = cn(DECK_CARD, FLAT);
  return { className, k, style };
});

const DECK = cn(DECK_BOX, styles.fan, PULSE);
const LINES = cn('flex flex-col gap-2', PULSE);
const WHY = cn('text-meta', RESULT_WHY);
const ACTIONS = cn(RESULT_ACTIONS, PULSE);

/**
 * Can't decide? Let us pick's placeholder: Watchlist and Roll again as flat
 * pills in their buttons' boxes (no real controls or finished surfaces in a
 * skeleton).
 */
export default function PickGhost() {
  return (
    <section aria-hidden className={PAGE_COLUMN} data-placeholder="pick-one">
      <div className={PICK_PANEL}>
        <div className={PICK_BODY}>
          <div className={DECK_FRAME}>
            <div className={DECK}>
              {FAN.map(({ className, k, style }) => (
                <span className={className} key={k} style={style} />
              ))}
            </div>
          </div>
          <div className={RESULT}>
            <span className={LINES}>
              <TextLine bar="h-5" className={RESULT_TITLE} width="w-48" />
              <TextLine className="text-meta" width="w-44" />
              <TextLine className={WHY} width="w-64" />
            </span>
            <div className={ACTIONS}>
              <WatchlistToggleGhost />
              <ButtonFace
                className={ROLL_WIDTH}
                icon={ROLL_GLYPH}
                variant="outline"
              >
                {ROLL_LABEL}
              </ButtonFace>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
