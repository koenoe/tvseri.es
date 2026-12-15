import { BAR_GLASS } from '@/components/ui/glass/glass';
import cn from '@/lib/cn';

/**
 * Finish setting up's card, shared by the card (`SetupRow`) and its
 * placeholder (`SetupRowGhost`), so the ghosts sit at the exact same height
 * and columns (`e2e/placeholders-home.spec.ts` parity).
 *
 * Uses `BAR_GLASS` + `rounded-12`: identical glass material and corners to
 * Home's `In progress` lane right below it.
 */
export const SETUP_CARD = cn(
  'relative isolate grid grid-cols-1 overflow-hidden rounded-12 px-5 py-6 md:grid-cols-[minmax(0,1.24fr)_minmax(260px,0.92fr)] md:gap-7 md:px-8 md:py-7',
  BAR_GLASS,
);

export const SETUP_LEFT =
  'relative z-2 flex min-w-0 flex-col items-start justify-center gap-4';

export const SETUP_EYEBROW = 'flex flex-wrap items-center gap-3';

export const SETUP_COPY_WRAP = 'flex flex-col gap-1.5';

export const SETUP_STAGE =
  'relative z-2 hidden min-h-[186px] items-center justify-center rounded-10 bg-white/[0.025] p-5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)] backdrop-blur-[10px] md:flex';

/** Five progress pills in the top eyebrow highlighting what is done vs left */
export const SETUP_BARS = 'inline-flex items-center gap-1.5';
export const SETUP_BAR = 'block h-[3.5px] w-[22px] rounded-full';

/** The row as a `data-slot`/`data-placeholder` name (`e2e` parity) */
export const SETUP_SLOT = 'setup';

export const setupBar = (done: boolean, isNext: boolean) =>
  cn(
    SETUP_BAR,
    done
      ? 'bg-white'
      : isNext
        ? 'bg-cyan shadow-[0_0_8px_rgb(0_255_255/0.7)]'
        : 'bg-white/24',
  );
