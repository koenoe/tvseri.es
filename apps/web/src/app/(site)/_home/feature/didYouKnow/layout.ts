/**
 * Did you know's layout, shared by the deck (`FactDeck`, `FactSlide`) and its
 * placeholder (`DidYouKnowGhost`). A plain module: the deck is a client
 * island, the placeholder renders on the server.
 */

import cn from '@/lib/cn';

import { PICTURE_CARD } from '../../pictureCard';

/**
 * The deck: the facts stacked in one place. From lg a 240px band, the
 * number beside the text and the dots bottom right; below lg
 * the phone's stack, whatever the width: at 800 the band's text column would
 * run under the dots. A picture card (`PICTURE_CARD`), its edge in the
 * card's own colour: the page colour under its 25% black, so the edge
 * disappears on a light page colour too (a fixed near-black would draw a
 * black outline there).
 */
export const DECK = cn(
  PICTURE_CARD,
  'grid grid-cols-1 rounded-14 bg-black/25 [--picture-edge:color-mix(in_srgb,var(--color-page)_75%,black)] md:rounded-16 lg:h-60',
);

/** The card's label, top left on the picture (a soft shadow under it) */
export const DECK_LABEL =
  'absolute top-6 right-4 left-4 z-3 [text-shadow:0_1px_8px_rgb(0_0_0/0.6)] lg:right-10 lg:left-10';

export const DECK_LABEL_ID = 'did-you-know-label';

/**
 * The dots (`PageDots`), the deck's only control: bottom left below lg,
 * under the text, as the Countdown's; bottom right from lg. Placed by
 * their 44px row, whose 12px padding stands outside the drawn dots: those
 * line up with the text below lg (16px in) and stand 28px from the right
 * from lg, their line 44px above the foot.
 */
export const DECK_DOTS =
  'absolute bottom-5.5 left-1 z-3 flex lg:right-4 lg:left-auto';

/**
 * One fact's text: the number column beside the sentence column (stacked
 * below lg, under the label and over the dots' foot). From lg it stops 140px from the right,
 * 40px left of the dots (28px in, four of them 72px wide), so a long
 * "Open …" never runs under them; at 1440 the text column keeps its 520px.
 */
export const FACT_BODY =
  'relative flex flex-col items-start gap-4 px-4 pt-16 pb-20 lg:absolute lg:inset-y-0 lg:right-35 lg:left-10 lg:flex-row lg:items-center lg:gap-9 lg:p-0 lg:pt-5.5';

export const FACT_NUMBER_COLUMN =
  'flex shrink-0 flex-col items-start gap-1 lg:min-w-50';

export const FACT_NUMBER =
  'text-[80px] leading-[68px] font-extrabold tracking-[-0.05em] text-white tabular-nums md:text-[112px] md:leading-[92px]';

export const FACT_UNIT =
  'text-body-sm leading-[normal] font-medium text-white/60';

export const FACT_TEXT_COLUMN =
  'flex w-full min-w-0 max-w-130 flex-col gap-3.5 lg:w-auto';

/** "Open Breaking Bad": a navigation button, as wide as its label */
export const FACT_OPEN = 'self-start';

export const FACT_SENTENCE =
  'text-[18px] leading-[26px] font-medium tracking-[-0.01em] text-white md:text-[22px] md:leading-[30px]';

/**
 * Room for the longest phrasing below lg (four lines on a phone, three from
 * md, with the longest real titles), so a pick on the dots never changes the deck's
 * height and the placeholder's lines match it. From lg the band is a fixed
 * 240px.
 */
export const FACT_SENTENCE_ROOM = 'min-h-[104px] md:min-h-[90px] lg:min-h-0';
