import { PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import Logo from '@/components/ui/Logo';
import { SEGMENT_CLASS, SEGMENT_OFF } from '@/components/ui/progress/Segments';
import cn from '@/lib/cn';

import { HEAD, INDICATOR, NARROW_COLUMN, TOP_BAR } from './layout';

const BAR = cn(SEGMENT_CLASS, SEGMENT_OFF);
const BARS = [0, 1, 2, 3, 4];

/**
 * The welcome's static shell: the top bar as it lands (the logo, the
 * indicator's bars) and a step's head as lines, at the step's place. The
 * Set up later button is left out: it is the member's to press, so it
 * draws with them.
 */
export default function WelcomeSkeleton() {
  const column = cn(NARROW_COLUMN, PULSE);
  return (
    <div className="relative h-dvh overflow-hidden">
      <div className={TOP_BAR}>
        <Logo className="max-md:h-5 max-md:w-[103.4px]" size={24} />
        <div
          className={cn(
            INDICATOR,
            'inline-flex h-6 items-center justify-center justify-self-center gap-1.5 rounded-full bg-white/5 px-2.5 md:h-7 md:gap-1 md:px-3',
          )}
        >
          {BARS.map((bar) => (
            <span className={BAR} key={bar} />
          ))}
        </div>
        <span />
      </div>
      <div aria-busy="true" aria-label="Loading" className={column}>
        <div className={HEAD}>
          <TextLine
            bar="h-8 md:h-11"
            className="h-12 md:h-16"
            width="w-[min(420px,80%)]"
          />
          <TextLine className="h-6 md:h-7" width="w-[min(360px,70%)]" />
        </div>
      </div>
    </div>
  );
}
