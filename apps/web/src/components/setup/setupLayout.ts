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
  'relative isolate grid grid-cols-1 overflow-hidden rounded-12 px-5 py-6 @[680px]:grid-cols-[minmax(0,1.24fr)_minmax(260px,0.92fr)] @[680px]:gap-7 @[680px]:px-8 @[680px]:py-7',
  BAR_GLASS,
);

export const SETUP_LEFT =
  'relative z-2 flex min-w-0 flex-col items-start justify-center gap-4';

/** 36 clear on its right: the title, count and bars wrap before the × */
export const SETUP_EYEBROW = 'flex flex-wrap items-center gap-x-3 gap-y-2 pr-9';

export const SETUP_COPY_WRAP = 'flex flex-col gap-1.5';
/** The step's heading, its body and the done count: the card's and its ghost's */
export const SETUP_HEADING = 'text-title-2 text-balance text-white';
export const SETUP_BODY =
  'max-w-[470px] text-body-sm text-pretty text-white/80';
export const SETUP_COUNT = 'text-body-sm text-white/60 tabular-nums';

export const SETUP_STAGE =
  'relative z-2 hidden min-h-[186px] min-w-0 items-center justify-center @[680px]:flex';

/** Five progress pills in the top eyebrow highlighting what is done vs left */
export const SETUP_BARS = 'inline-flex items-center gap-1.5';
export const SETUP_BAR = 'block h-[3.5px] w-[22px] rounded-full';

/** The row as a `data-slot`/`data-placeholder` name (`e2e` parity) */
export const SETUP_SLOT = 'setup';

/**
 * Finish setting up and the empty states that lead into it aren't drawn on a
 * member's first visit here, when no hint said setup was open
 * (`data-setup-unknown`, `htmlHints.ts`): their space wasn't held, and
 * appearing would push the page down. They show from the next visit.
 */
export const SETUP_HELD_BACK = '[html[data-setup-unknown]_&]:hidden';

export const setupBar = (done: boolean, isNext: boolean) =>
  cn(
    SETUP_BAR,
    done
      ? 'bg-white'
      : isNext
        ? 'bg-cyan shadow-[0_0_8px_rgb(0_255_255/0.7)]'
        : 'bg-white/24',
  );
