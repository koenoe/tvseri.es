import { CARD_PAD } from '@/components/ui/card/cardStyles';
import { GHOST_FILL, GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { CARD_STACK, NARROW_COLUMN } from '../layout';
import WelcomeScroll from '../WelcomeScroll';
import { BAR_OVER, FootGhost, HeadGhost } from './parts';

const CARD_GHOST = cn(
  'rounded-16',
  GHOST_FILL,
  CARD_PAD,
  'md:p-7',
  'flex flex-col gap-4',
);

/** Step 4 (`UsernameStep`): the field's card, then the profile preview's */
export default function UsernameGhost() {
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <div className={NARROW_COLUMN}>
          <HeadGhost titleWidth="w-[min(360px,76vw)]" />
          <div className={CARD_STACK}>
            <div className={CARD_GHOST}>
              <span
                className={cn('block h-12 w-full rounded-10', GHOST_FILL_OVER)}
              />
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'size-3.5 shrink-0 rounded-full',
                    GHOST_FILL_OVER,
                  )}
                />
                <span className={cn(BAR_OVER, 'h-4 w-52 max-w-full')} />
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <span
                  className={cn('block h-9 w-28 rounded-full', GHOST_FILL_OVER)}
                />
                <span className={cn(BAR_OVER, 'h-4 w-64 max-w-full')} />
              </div>
            </div>
            <div className={CARD_GHOST}>
              <div className="flex flex-col gap-1.5">
                <span className={cn(BAR_OVER, 'h-5 w-32')} />
                <span className={cn(BAR_OVER, 'h-4 w-56 max-w-full')} />
              </div>
            </div>
          </div>
        </div>
      </WelcomeScroll>
      <FootGhost />
    </div>
  );
}
