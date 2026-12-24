/*
 * What sticks to the window's top makes room for the floating header pill
 * while it shows: its sticking point moves down, in step with the pill
 * (HeaderFrame: 240 ms on the sheet curve), and back up when the pill hides.
 * Never a `translate`: that pushed an element that had not reached its
 * sticking point yet, and lay clear of the pill, down all the same.
 *
 * `--pill-room` (globals.css) is a length of the element's own, so the move
 * eases and a sticking point that changes for another reason doesn't.
 *
 * Full class strings, for Tailwind's scan.
 */

/**
 * A desktop sidebar (profile, Stats, settings, person), 32px under the
 * window's top. The pill ends 80px from it (24 + 56), so 64 clears it by 16.
 *
 * A page that opens while the pill of the page before it still shows (a link
 * pressed on a scrolled page) holds it in place for its first 400 ms
 * (`sticky-settle` in globals.css), by when the header has reset.
 *
 * Its 64px bottom margin is air over the footer where the sidebar is the
 * longest column. Without it a short shelf's footer slid into a 900px window
 * as the shelf's ghosts made way (`placeholders-profile.spec.ts`).
 */
export const STICKY_SIDEBAR_LG =
  'lg:mb-16 lg:sticky lg:top-[calc(32px+var(--pill-room))] lg:animate-[sticky-settle_400ms] lg:transition-[--pill-room] lg:duration-240 lg:ease-sheet lg:header-floating:[--pill-room:64px]';
