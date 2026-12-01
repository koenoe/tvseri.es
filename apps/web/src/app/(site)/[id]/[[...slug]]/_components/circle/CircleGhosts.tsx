import { MeterGhost } from '@/components/circle/LevelMeter';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { CARD_ROW, HAIRLINE, LINE_ROW, PERSON } from './circleBoxes';

const ICON = cn('size-[13px] shrink-0 rounded-[3px]', GHOST_FILL);
const bar = (width: string) =>
  cn('block h-2 shrink-0 rounded-4', width, GHOST_FILL);
const NAME_ONE = bar('w-[30px]');
const STATE_ONE = bar('w-[50px]');
const NAME_TWO = bar('w-6');
const STATE_TWO = bar('w-[72px]');
const SECOND = cn(PERSON, 'max-md:hidden');
/** "+N in your circle ›" at the card row's end, the outline chip on the line */
const LINK = cn(bar('w-[132px]'), 'ml-auto');
const CHIP = cn('ml-0.5 block h-7.5 w-28 shrink-0 rounded-full', GHOST_FILL);

/** The two named people, the second on desktop only */
function PeopleGhost() {
  return (
    <>
      <span className={PERSON}>
        <MeterGhost size="chip" />
        <span className={NAME_ONE} />
        <span className={STATE_ONE} />
      </span>
      <span className={SECOND}>
        <MeterGhost size="chip" />
        <span className={NAME_TWO} />
        <span className={STATE_TWO} />
      </span>
    </>
  );
}

const LINE_GHOST = cn(LINE_ROW, PULSE);

/** Your circle's line while it loads: the real parts' sizes in the ghost fill */
export function CircleLineGhost() {
  return (
    <div
      aria-hidden="true"
      className={LINE_GHOST}
      data-placeholder="circle-line"
    >
      <span className={ICON} />
      <PeopleGhost />
      <span className={CHIP} />
    </div>
  );
}

const CARD_GHOST = cn(CARD_ROW, PULSE);

/** Your circle's row in the card while it loads, under the card's hairline */
export function CircleCardGhost() {
  return (
    <div aria-hidden="true" data-placeholder="circle-card">
      <div className={HAIRLINE} />
      <div className={CARD_GHOST}>
        <span className={ICON} />
        <PeopleGhost />
        <span className={LINK} />
      </div>
    </div>
  );
}
