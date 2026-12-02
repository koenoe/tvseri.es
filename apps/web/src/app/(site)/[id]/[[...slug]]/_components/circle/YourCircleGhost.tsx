import { PULSE } from '@/components/ui/ghost/ghosts';
import LevelMeter from '@/components/ui/meter/LevelMeter';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import {
  CIRCLE_BOXES,
  type CircleVariant,
  HAIRLINE,
  PERSON,
} from './circleBoxes';
import { WIDTH_ONLY } from './circleRules';

const ICON = cn('size-[13px] shrink-0 rounded-[3px]', GHOST_FILL);
const bar = (width: string) =>
  cn('block h-2 shrink-0 rounded-4', width, GHOST_FILL);
const NAME_ONE = bar('w-[30px]');
const STATE_ONE = bar('w-[50px]');
const NAME_TWO = bar('w-6');
const STATE_TWO = bar('w-[72px]');
const SECOND = cn(PERSON, WIDTH_ONLY.desktop);

/** "+N in your circle ›" at the card row's end; the outline chip on the line */
const OPENER: Readonly<Record<CircleVariant, string>> = {
  card: cn(bar('w-[132px]'), 'ml-auto'),
  line: cn('ml-0.5 block h-7.5 w-28 shrink-0 rounded-full', GHOST_FILL),
};

const ROW: Readonly<Record<CircleVariant, string>> = {
  card: cn(CIRCLE_BOXES.card.row, PULSE),
  line: cn(CIRCLE_BOXES.line.row, PULSE),
};

/**
 * Your circle while it loads, in either place: the real parts' sizes in the
 * ghost fill (the icon, the meters, a name and a state for each of the two
 * people, the second on desktop only, and the opener); in the card under
 * its hairline.
 */
export default function YourCircleGhost({
  variant,
}: Readonly<{ variant: CircleVariant }>) {
  const row = (
    <div className={ROW[variant]}>
      <span className={ICON} />
      <span className={PERSON}>
        <LevelMeter level="ghost" size="chip" />
        <span className={NAME_ONE} />
        <span className={STATE_ONE} />
      </span>
      <span className={SECOND}>
        <LevelMeter level="ghost" size="chip" />
        <span className={NAME_TWO} />
        <span className={STATE_TWO} />
      </span>
      <span className={OPENER[variant]} />
    </div>
  );
  const name = `circle-${variant}`;
  return (
    <div aria-hidden="true" data-placeholder={name}>
      {variant === 'card' ? <div className={HAIRLINE} /> : null}
      {row}
    </div>
  );
}
