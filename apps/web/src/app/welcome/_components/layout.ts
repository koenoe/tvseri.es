import cn from '@/lib/cn';

/**
 * The welcome's frame, shared by the steps and their placeholder so the
 * placeholder sits where the step lands: a pinned transparent top bar, a
 * full-viewport masked scroll pane (fading content under the top bar and
 * behind the floating bottom pills), one centred column, and the head.
 */
export const TOP_BAR =
  'pointer-events-none absolute inset-x-0 top-0 z-20 grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 md:h-20 md:px-8';

const SCROLL_BASE =
  'h-full overflow-y-auto overflow-x-clip overscroll-y-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

/**
 * Alpha-masks scrolling content so posters and headings fade completely out
 * under the pinned top bar (no ghosting behind the logo, dots or Set up later)
 * and fade cleanly behind the floating bottom pills into the live backdrop.
 */
const SCROLL_MASK =
  '[mask-image:linear-gradient(to_bottom,transparent_0,transparent_calc(var(--welcome-top)-16px),#000_calc(var(--welcome-top)+24px),#000_calc(100%-var(--welcome-foot)),transparent_100%)]';

export const SCROLL_PANE = cn(
  SCROLL_BASE,
  SCROLL_MASK,
  '[--welcome-top:64px] [--welcome-foot:88px] md:[--welcome-top:80px] md:[--welcome-foot:96px]',
);

export const CENTERED_SCROLL_PANE = cn(
  SCROLL_BASE,
  SCROLL_MASK,
  '[--welcome-top:64px] [--welcome-foot:64px] md:[--welcome-top:80px] md:[--welcome-foot:72px]',
);

const COLUMN =
  'relative z-1 mx-auto flex w-full flex-col items-stretch gap-6 px-4 pt-20 md:gap-8 md:px-8 md:pt-28';

/** Room under the last row for the floating pills and bottom fade */
export const FOOT_ROOM = 'pb-28 md:pb-32';

/** Short steps (Services, Username, History) centre vertically when they fit */
const CENTERED = 'min-h-full justify-center pb-20 md:pb-24';

export const WIDE_COLUMN = cn(COLUMN, FOOT_ROOM, 'max-w-[1088px]');
export const CENTERED_WIDE_COLUMN = cn(COLUMN, CENTERED, 'max-w-[1088px]');
export const NARROW_COLUMN = cn(COLUMN, CENTERED, 'max-w-[640px]');

export const HEAD = 'flex flex-col items-center gap-3 text-center';
export const HEAD_TITLE = 'font-display text-display text-balance text-white';
export const HEAD_BODY =
  'max-w-[560px] text-body-sm text-pretty text-white/80 md:text-body';

/** The step indicator's placeholder width */
export const INDICATOR = 'w-24 md:w-32';
