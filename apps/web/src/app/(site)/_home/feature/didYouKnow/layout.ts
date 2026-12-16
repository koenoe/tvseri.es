/**
 * Did you know's layout, shared by the deck (`FactDeck`, `FactSlide`) and its
 * placeholder (`DidYouKnowGhost`). A plain module: the deck is a client
 * island, the placeholder renders on the server.
 */

import cn from '@/lib/cn';

import { PICTURE_CARD } from '../../pictureCard';

/**
 * The deck: the facts stacked in one place, the dots top right at every
 * width (`DECK_OVERLINE`). From lg a 240px band, the number beside the text;
 * below lg the phone's stack, whatever the width (at 800 the band's text
 * column would run under the dots), "Open {series}" bottom left. A picture
 * card (`PICTURE_CARD`), its edge in the card's own colour: the page colour
 * under its 25% black, so the edge disappears on a light page colour too (a
 * fixed near-black would draw a black outline there). The card clips what
 * leaves it, so the dots' title opens below them (`tipSide`), and it is a
 * size container so a long title wraps inside it.
 */
export const DECK = cn(
  PICTURE_CARD,
  '@container grid grid-cols-1 rounded-14 bg-black/25 [--picture-edge:color-mix(in_srgb,var(--color-page)_75%,black)] md:rounded-16 lg:h-60',
);

/** The label's shadow: it sits on the picture */
export const DECK_LABEL = '[text-shadow:0_1px_8px_rgb(0_0_0/0.6)]';

/**
 * The label and the dots (`OverlineRow`), the deck's only control, top
 * right: the label's 20px line 24px down, centred at 34px, the drawn dots
 * 16px from the card's right edge (28px from lg). The card clips what leaves
 * it, so the dots' title opens below them and wraps to keep 16px from the
 * card's left edge (with the dots row's right inset: `--tip-card-inset`).
 */
export const DECK_OVERLINE =
  'top-6 right-4 left-4 [--tip-card-inset:20px] lg:right-7 lg:left-10 lg:[--tip-card-inset:32px]';

/**
 * One fact's text: the number column beside the sentence column (stacked
 * below lg, under the label, "Open {series}" last). From lg it stops 140px
 * from the right, 40px left of the dots (28px in, four of them 72px wide),
 * so the text column never runs under them; at 1440 it keeps its 520px.
 */
export const FACT_BODY =
  'relative flex flex-col items-start gap-4 px-4 pt-16 pb-6.5 lg:absolute lg:inset-y-0 lg:right-35 lg:left-10 lg:flex-row lg:items-center lg:gap-9 lg:p-0 lg:pt-5.5';

export const FACT_NUMBER_COLUMN =
  'flex shrink-0 flex-col items-start gap-1 lg:min-w-50';

export const FACT_NUMBER =
  'text-[80px] leading-[68px] font-extrabold tracking-[-0.05em] text-white tabular-nums md:text-[112px] md:leading-[92px]';

export const FACT_UNIT =
  'text-body-sm leading-[normal] font-medium text-white/60';

export const FACT_TEXT_COLUMN =
  'flex w-full min-w-0 max-w-130 flex-col gap-3.5 lg:w-auto';

/** "Open Breaking Bad": a navigation button, as wide as its label. */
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
