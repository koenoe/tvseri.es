/**
 * The show page's section frames, shared by the page and its loading shell
 * (`ShowSkeleton`), so both draw the same boxes.
 */

export const CAST_FRAME = 'mx-auto w-full max-w-page px-gutter';

/**
 * "Created by"'s line, at every width. Desktop's actions row carries its own
 * 24px above it; the phone's carries none, so the line takes the 32px the
 * stack keeps under the actions.
 */
export const CREATED_BY_LINE = 'max-md:mt-8';

export const EPISODES_SECTION =
  'relative z-26 mx-auto mt-10 mb-16 w-full max-w-page px-gutter md:mb-22';

export const RECOMMENDATIONS_FRAME = '-mt-0.5';

/**
 * Its negative bottom margin is the footer's air (48px, 64 from md), so no
 * stripe of page colour lies between the two bands. Kept on the band itself: a
 * rule on the document would still match a show page the router keeps, hidden,
 * after leaving it.
 */
export const LOWER_BAND =
  'relative mt-10 -mb-12 py-10 after:pointer-events-none after:absolute after:inset-0 after:bg-black/10 md:mt-22 md:-mb-16 md:py-16';

export const LOWER_BAND_INNER = 'relative z-[1] mx-auto max-w-page px-gutter';

export const STORYLINE_GRID =
  'mb-10 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-10';

/** As tall as its own text: the keywords beside it never stretch it. */
export const STORYLINE_BOX =
  'self-start rounded-12 bg-white/3.5 p-4 text-body text-white/80 md:col-span-2';

export const INFORMATION_GRID =
  'grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-x-10';

/**
 * 12px around its content on phones (44px tall for one row, a tap target), 10px
 * on desktop (40px). The hero's spacing around it is in `hero/heroLayout.ts`.
 */
export const PROGRESS_LINE_SPACE =
  '-ml-2.5 mb-2 w-[calc(100%+20px)] py-3 max-md:-mt-3 md:mb-4 md:w-[730px] md:max-w-[calc(100%+20px)] md:py-2.5';

/**
 * The hero with its cast fills the first screen from md, whatever the
 * synopsis' length: what is left over goes above the title (`HeroGrid`), so
 * the text sits as low as it can, clear of the art's faces.
 *
 * On a laptop's window (from lg, under 1050px high) the cast only peeks: the
 * box is as high as the window but starts under the 80px header, so with the
 * 27px below them 43px of the 96px faces shows. Without a cast nothing may
 * hang over the foot (the actions would). A higher window has room for the
 * faces whole, with air under them that grows with it (68px at 1100, 82px at
 * 1200). A window too low for it all keeps `HERO_SPACER`'s place, and the
 * docked tray places the hero itself.
 */
export const FIRST_SCREEN =
  'md:flex md:min-h-[calc(100svh-80px-max(5px,14svh-113px))] md:flex-col md:has-data-docked:min-h-0 lg:[@media(max-height:1049px)]:has-[[data-slot=cast],[data-placeholder=cast]]:not-has-data-docked:min-h-svh';
