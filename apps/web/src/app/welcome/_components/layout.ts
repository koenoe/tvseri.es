import cn from '@/lib/cn';

/**
 * The welcome's frame, shared by the steps and their placeholder so the
 * placeholder sits where the step lands: a pinned transparent top bar centered
 * inside `max-w-page` (matching the site header), a full-viewport masked scroll
 * pane (mask on a non-scrolling wrapper, scroll on its child), one centred
 * column, and the head.
 */
export const TOP_BAR =
  'pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto grid h-16 w-full max-w-page grid-cols-[1fr_auto_1fr] items-center gap-3 px-gutter md:h-20';

export const SCROLL_BASE =
  'h-full overflow-y-auto overflow-x-clip overscroll-y-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

/**
 * Alpha-masks scrolling content so posters and headings fade completely out
 * under the pinned top bar (no ghosting behind the logo, dots or Set up later)
 * and fade cleanly behind the floating bottom pills into the live backdrop.
 */
const MASK_GRADIENT =
  'h-full [mask-image:linear-gradient(to_bottom,transparent_0,transparent_calc(var(--welcome-top)-16px),#000_calc(var(--welcome-top)+24px),#000_calc(100%-var(--welcome-foot)),transparent_100%)]';

export const SCROLL_MASK = cn(
  MASK_GRADIENT,
  '[--welcome-top:64px] [--welcome-foot:88px] md:[--welcome-top:80px] md:[--welcome-foot:96px]',
);

export const CENTERED_SCROLL_MASK = cn(
  MASK_GRADIENT,
  '[--welcome-top:64px] [--welcome-foot:24px] md:[--welcome-top:80px] md:[--welcome-foot:24px]',
);

const COLUMN =
  'relative mx-auto flex w-full flex-col items-stretch gap-8 px-gutter pt-24 md:gap-11 md:pt-32';

/** Room under the last row for the floating pills and bottom fade */
export const FOOT_ROOM = 'pb-32 md:pb-36';

/** Short steps (Services, Username, History) centre vertically when they fit */
const CENTERED = 'min-h-full justify-center pb-12 md:pb-16';

export const WIDE_COLUMN = cn(COLUMN, FOOT_ROOM, 'max-w-page');
export const CENTERED_WIDE_COLUMN = cn(COLUMN, CENTERED, 'max-w-page');
/** Connected apps card width matching Settings 1:1 (904px inner) so action rows sit on one line */
export const SETTINGS_COLUMN = cn(COLUMN, CENTERED, 'max-w-[968px]');
export const NARROW_COLUMN = cn(COLUMN, CENTERED, 'max-w-[640px]');

export const HEAD = 'flex flex-col items-center gap-4 text-center';
export const HEAD_TITLE = 'font-display text-display text-balance text-white';
export const HEAD_BODY =
  'max-w-[560px] text-body-sm text-pretty text-white/80 md:text-body';

/** Shared poster grid for Watching, Watched, and their skeletons */
export const WELCOME_POSTER_GRID =
  'grid grid-cols-3 gap-x-3 gap-y-5 md:grid-cols-4 md:gap-x-5 md:gap-y-7 lg:grid-cols-6';
