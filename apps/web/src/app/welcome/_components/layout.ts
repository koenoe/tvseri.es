import cn from '@/lib/cn';

/**
 * Centered Welcome stage over the full-bleed viewport Ground: caps width to
 * `max-w-page` (1280px, matching the rest of the site) and caps height to
 * `960px` on tall desktop monitors so TopBar, centered steps, and the pinned
 * bottom-right Back/Continue bar stay tightly composed at one consistent
 * coordinate across all five steps.
 */
export const WELCOME_STAGE =
  'relative h-full w-full max-w-page md:max-h-[960px]';

export const TOP_BAR =
  'pointer-events-none absolute inset-x-0 top-0 z-20 grid h-16 w-full grid-cols-[1fr_auto_1fr] items-center gap-3 px-gutter md:h-20';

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
  '[--welcome-top:64px] [--welcome-foot:88px] md:[--welcome-top:80px] md:[--welcome-foot:96px]',
);

const COLUMN =
  'relative mx-auto flex w-full flex-col items-stretch gap-8 px-gutter pt-24 md:gap-11 md:pt-28';

/** Room under the last row for the pinned bottom pills and fade */
export const FOOT_ROOM = 'pb-32 md:pb-36';

/** Short steps (Services, Username, History) centre vertically when they fit */
const CENTERED = 'min-h-full justify-center pb-24 md:pb-28';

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
