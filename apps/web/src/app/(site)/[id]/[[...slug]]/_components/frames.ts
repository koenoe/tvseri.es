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
 * The hero with its cast: from md at least the window's height, so the faces
 * end just above its foot whatever the synopsis' length and the title sits as
 * low as that allows. What is left over goes above the title (`HeroGrid`).
 * The air under the faces grows with the window (32px at 850, 82px at 1200),
 * and a window too low for it all keeps `HERO_SPACER`'s place. The docked
 * tray places the hero itself.
 */
export const FIRST_SCREEN =
  'md:flex md:min-h-[calc(100svh-80px-max(5px,14svh-113px))] md:flex-col md:has-data-docked:min-h-0';
