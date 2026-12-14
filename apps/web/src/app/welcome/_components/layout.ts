import cn from '@/lib/cn';

/**
 * The welcome's frame, shared by the steps and their placeholder so the
 * placeholder sits where the step lands: the top bar, one centred column
 * (wide for the grids, narrow for a single block) and the head.
 */
export const TOP_BAR =
  'relative z-10 grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 md:h-20 md:px-8';

const COLUMN =
  'relative z-1 mx-auto flex w-full flex-col items-stretch gap-6 px-4 pt-4 md:gap-8 md:px-8 md:pt-8';

/** Room under the last row for the floating pills */
export const FOOT_ROOM = 'pb-28 md:pb-32';

/** Short steps (Services, Username, History) centre vertically when they fit */
const CENTERED =
  'min-h-[calc(100dvh-64px)] justify-center pb-24 md:min-h-[calc(100dvh-80px)] md:pb-24';

export const WIDE_COLUMN = cn(COLUMN, FOOT_ROOM, 'max-w-[1088px]');
export const CENTERED_WIDE_COLUMN = cn(COLUMN, CENTERED, 'max-w-[1088px]');
export const NARROW_COLUMN = cn(COLUMN, CENTERED, 'max-w-[640px]');

export const HEAD = 'flex flex-col items-center gap-3 text-center';
export const HEAD_TITLE = 'font-display text-display text-balance text-white';
export const HEAD_BODY =
  'max-w-[560px] text-body-sm text-pretty text-white/80 md:text-body';

/** The step indicator's placeholder width */
export const INDICATOR = 'w-24 md:w-32';
