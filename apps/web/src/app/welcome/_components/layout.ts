import { CARD_PAD } from '@/components/ui/card/cardStyles';
import cn from '@/lib/cn';

/**
 * Centered Welcome stage over the full-bleed viewport Ground: fills the full
 * viewport height (natural full-viewport scrolling) and caps width to
 * `max-w-page` (1280px, matching the rest of the site).
 */
export const WELCOME_STAGE = 'relative h-full w-full max-w-page';

export const TOP_BAR =
  'pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto grid h-16 w-full max-w-page grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-gutter md:h-20 md:gap-3';

export const SCROLL_BASE =
  'h-full overflow-y-auto overflow-x-clip overscroll-y-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

/**
 * Alpha-masks scrolling content so posters and headings fade completely out
 * under the pinned top bar (no ghosting behind the logo, dots or Set up later)
 * and fade cleanly behind the floating bottom pills into the live backdrop.
 */
const MASK_GRADIENT =
  'h-full [mask-image:linear-gradient(to_bottom,transparent_0,transparent_calc(var(--welcome-top)-16px),#000_calc(var(--welcome-top)+24px),#000_calc(100%-var(--welcome-foot)),transparent_calc(100%-var(--welcome-clear,0px)))]';

/**
 * The bar's quiet action (`data-quiet`) has no surface of its own: stacked
 * over Back and the primary on phones, at the bar's left from md, where the
 * column runs under it until ~1240px. Content is gone (`--welcome-clear`)
 * before it reaches the bar's row, and on phones the room under the last row
 * grows by it. The static shell holds every step's ghost, so its quiet ghost
 * (`data-shell-quiet`) counts only on the last step, the one it is on
 */
const QUIET_FOOT =
  '[:root:is(:has([data-quiet]),[data-welcome-step=history]:has([data-shell-quiet]))_&]:[--welcome-foot:176px] [:root:is(:has([data-quiet]),[data-welcome-step=history]:has([data-shell-quiet]))_&]:[--welcome-clear:120px] md:[:root:is(:has([data-quiet]),[data-welcome-step=history]:has([data-shell-quiet]))_&]:[--welcome-foot:144px] md:[:root:is(:has([data-quiet]),[data-welcome-step=history]:has([data-shell-quiet]))_&]:[--welcome-clear:96px]';

export const SCROLL_MASK = cn(
  MASK_GRADIENT,
  '[--welcome-top:64px] [--welcome-foot:88px] md:[--welcome-top:80px] md:[--welcome-foot:96px]',
  QUIET_FOOT,
);

/**
 * On a short window (a laptop or tablet under 760px tall) the head sits
 * closer to the bar and the card, so the services card's one row still ends
 * above Skip.
 */
const COLUMN =
  'relative mx-auto flex w-full flex-col items-stretch gap-8 px-gutter pt-24 md:gap-11 md:pt-28 md:[@media(max-height:760px)]:gap-8 md:[@media(max-height:760px)]:pt-22';

/** Room under the last row for the pinned bottom pills and fade */
const FOOT_ROOM =
  'pb-32 md:pb-36 max-md:[:root:is(:has([data-quiet]),[data-welcome-step=history]:has([data-shell-quiet]))_&]:pb-[184px]';

/** Short steps (Services, Username, History) centre vertically when they fit */
const CENTERED = cn('min-h-full justify-center', FOOT_ROOM);

export const WIDE_COLUMN = cn(COLUMN, FOOT_ROOM, 'max-w-page');
export const CENTERED_WIDE_COLUMN = cn(COLUMN, CENTERED, 'max-w-page');
/** Connected apps card width matching Settings 1:1 (904px inner) so action rows sit on one line */
export const SETTINGS_COLUMN = cn(COLUMN, CENTERED, 'max-w-[968px]');
/** The username's cards 720 wide, as the prototype draws them (720 + the 32px gutters) */
export const NARROW_COLUMN = cn(COLUMN, CENTERED, 'max-w-[784px]');
/** Cards that belong together (the username's field and its preview): 24px apart, as the prototype, not the column's gap */
export const CARD_STACK = 'flex flex-col gap-6';
/** The username's two cards, and their ghosts' (`UsernameGhost`) */
export const USERNAME_CARD = cn(CARD_PAD, 'flex flex-col gap-4 md:p-7');
/** The preview's handle */
export const HANDLE_CLASS = 'truncate text-body-sm font-semibold text-white';

export const HEAD = 'flex flex-col items-center gap-4 text-center';
/**
 * From md to lg the 56px title wraps (a 704px column at 768), and that second
 * line costs the services card its place above Skip under 802px tall (one
 * row's height, `viewportFit`): there the title takes the phone's display
 * size and one line, as it has just under md. Its ghost draws the same words
 * in these classes (`HeadGhost`), so it wraps with it.
 */
export const HEAD_TITLE =
  'font-display text-display text-balance text-white md:max-lg:[@media(max-height:801px)]:text-[40px]/12';
export const HEAD_BODY =
  'max-w-[560px] text-body-sm text-pretty text-white/80 md:text-body';

/**
 * The opening (`Intro`) and its ghost: a scroll pane, the column over the
 * backdrop, and its stack at the column's foot
 */
export const INTRO_SCROLL =
  'h-full overflow-y-auto overscroll-y-contain scrollbar-none';
export const INTRO_COLUMN =
  'relative z-1 mx-auto flex min-h-full w-full max-w-page flex-col px-gutter pt-20 pb-20 md:pt-24 md:pb-28';
export const INTRO_STACK =
  'mt-auto flex max-w-[600px] flex-col items-start gap-5';

/** Shared poster grid for Watching, Watched, and their skeletons */
export const WELCOME_POSTER_GRID =
  'grid grid-cols-2 gap-x-3 gap-y-5 min-[380px]:grid-cols-3 md:grid-cols-4 md:gap-x-5 md:gap-y-7 lg:grid-cols-6';

/**
 * Per width (2, 3, 4 and 6 columns), the tracks for a set of 1, 2… tiles
 * that doesn't fill the row: that many tracks, each one column of the full
 * grid wide (its width less the column gaps, over the columns), so a tile
 * keeps its size. Literal strings, so Tailwind finds them.
 */
const SHORT_ROW_TRACKS: ReadonlyArray<ReadonlyArray<string>> = [
  ['grid-cols-[calc((100%-var(--spacing)*3)/2)]'],
  [
    'min-[380px]:grid-cols-[calc((100%-var(--spacing)*6)/3)]',
    'min-[380px]:grid-cols-[repeat(2,calc((100%-var(--spacing)*6)/3))]',
  ],
  [
    'md:grid-cols-[calc((100%-var(--spacing)*15)/4)]',
    'md:grid-cols-[repeat(2,calc((100%-var(--spacing)*15)/4))]',
    'md:grid-cols-[repeat(3,calc((100%-var(--spacing)*15)/4))]',
  ],
  [
    'lg:grid-cols-[calc((100%-var(--spacing)*25)/6)]',
    'lg:grid-cols-[repeat(2,calc((100%-var(--spacing)*25)/6))]',
    'lg:grid-cols-[repeat(3,calc((100%-var(--spacing)*25)/6))]',
    'lg:grid-cols-[repeat(4,calc((100%-var(--spacing)*25)/6))]',
    'lg:grid-cols-[repeat(5,calc((100%-var(--spacing)*25)/6))]',
  ],
];

/**
 * The poster grid for a set of `count` tiles. Where the whole set is
 * shorter than a row, the row is centred under the centred head; a full
 * first row, and the last row of a longer set, stay as the grid lays them.
 * A set with a page still to come (`more`) stays as the grid lays it too:
 * that page fills the row, and the tiles would jump left when it lands.
 */
export function welcomePosterGrid(count: number, more = false): string {
  if (more) {
    return WELCOME_POSTER_GRID;
  }
  const short = SHORT_ROW_TRACKS.map((tracks) => tracks[count - 1]).filter(
    (tracks): tracks is string => tracks !== undefined,
  );
  return short.length === 0
    ? WELCOME_POSTER_GRID
    : cn(WELCOME_POSTER_GRID, short, 'justify-center');
}

/** Each width's centred text, in `SHORT_ROW_TRACKS`' order. Literal strings, so Tailwind finds them. */
const SHORT_ROW_TEXT = [
  'text-center',
  'min-[380px]:text-center',
  'md:text-center',
  'lg:text-center',
] as const;

/**
 * A line over the poster grid ("3 results") for a set of `count` tiles:
 * centred from the width where `welcomePosterGrid` centres the set (a set
 * short at one width is short at every wider one), at the start below it.
 */
export function welcomeGridLine(count: number): string {
  const first = SHORT_ROW_TRACKS.findIndex(
    (tracks) => tracks[count - 1] !== undefined,
  );
  return SHORT_ROW_TEXT[first] ?? '';
}

/**
 * The bottom action bar's box, for the bar (`fixed`) and its skeleton
 * (`absolute` in the stage): Back and the primary on the right, the quiet
 * action (`withQuiet`) on the left
 */
export const actionBarClass = (
  position: 'absolute' | 'fixed',
  withQuiet: boolean,
) =>
  cn(
    position,
    'pointer-events-none inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-page flex-col items-start gap-2 px-gutter pt-3 md:bottom-12 md:flex-row md:items-center md:gap-2',
    withQuiet ? 'md:justify-between' : 'md:justify-end',
  );

/** Back and the primary, together on the bar's right */
export const ACTION_BAR_BUTTONS =
  'flex w-full items-center justify-between gap-2 md:w-auto md:justify-end';

/** The primary's width: the phone's row, from 176px on wider screens */
export const ACTION_BAR_PRIMARY =
  'min-w-0 flex-1 justify-center sm:min-w-[176px] sm:flex-none';
