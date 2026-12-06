/**
 * Where a slide's text sits, shared by the slide and the spotlight's
 * placeholder so the ghost stands exactly where the text will; the dots under
 * it (`Dots`) 20px below the hook line, so the line and the dots read as two
 * things.
 */
export const SLIDE_BODY =
  'absolute inset-x-gutter bottom-[30px] flex flex-col items-center gap-3 text-center md:inset-x-auto md:bottom-6 md:left-8 md:max-w-[720px] md:items-start md:gap-0 md:text-left';

/**
 * The stage: 788 on desktop (the text ends 24px above its foot, so with the
 * rows' 40px the first row sits one row gap, 64px, under the hook line), on
 * a phone 553px of art + 23px for the text's foot and the dots.
 *
 * On a desktop-width screen shorter than that (a Duo held open wide, a
 * landscape tablet, a short laptop window) it is the screen's height, so the
 * text and the dots stay on the first screen; `svh`, the height with
 * Safari's bars shown, so the stage doesn't resize as they hide on scroll.
 * Never under 400: the text is 310px from the foot, under the 80px header.
 */
export const SPOTLIGHT_STAGE =
  'relative h-[576px] md:h-[clamp(400px,100svh,788px)]';

/** The text's frame: the stage (the phone's art starts 47px above it, under the header) */
export const SPOTLIGHT_TEXT_FRAME =
  'pointer-events-none absolute inset-x-0 top-0 h-full';

/**
 * Where the dots' row (44px tall, `PageDots`) sits, shared by the dots and the
 * placeholder. The row hangs 16px past a phone's stage, over the rows below
 * (positioned, for the glow), so the whole 44px takes the tap.
 */
export const SPOTLIGHT_DOTS =
  'pointer-events-auto absolute inset-x-0 -bottom-4 z-10 flex justify-center md:inset-x-auto md:right-7 md:bottom-4';
