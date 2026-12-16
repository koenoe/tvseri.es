/**
 * The Countdown's layout, shared by
 * the card (`Countdown`, `CountdownBody`, `CountdownSwitch`) and its
 * placeholder (`CountdownGhost`). A plain module: the switch is a client
 * island, the rest renders on the server.
 *
 * One wide card: the label top left, the dots opposite it top right (none
 * with one premiere); the count, the 30-day line, the logo, the date with the
 * season bottom left, in the same place with one premiere or three. With one,
 * "Open" stands in the foot: bottom right from lg, a row of its own under
 * the count below it.
 */

import cn from '@/lib/cn';

import { PICTURE_CARD } from '../pictureCard';

/** A picture card (`PICTURE_CARD`): the backdrops reach a pixel past it */
export const COUNTDOWN_CARD = cn(
  PICTURE_CARD,
  '@container h-[440px] rounded-16 bg-[#0e1011] [--picture-edge:#0e1011] lg:h-[400px]',
);

/** The label with a soft shadow: it sits on the picture */
export const COUNTDOWN_LABEL =
  'text-white/80 [text-shadow:0_1px_8px_rgb(0_0_0/0.6)] [&_svg]:drop-shadow-[0_1px_4px_rgb(0_0_0/0.6)]';

/**
 * The label and the dots (`OverlineRow`), as Did you know's: the label's 20px
 * line 24px down (32px from md), the drawn dots at the label's inset from the
 * right edge (20px, 40px from md). The card clips what leaves it, so the
 * dots' title opens below them, kept 16px from the card's left edge with the
 * dots row's right inset (`--tip-card-inset`).
 */
export const COUNTDOWN_OVERLINE =
  'top-6 right-5 left-5 [--tip-card-inset:24px] md:top-8 md:right-10 md:left-10 md:[--tip-card-inset:44px]';

/**
 * The Feature variant's logo (`TitleArt`) sits mid-column here, not on the foot
 * (an override): the count above it is the card's headline, the date below it
 * the answer. So the column keeps its own insets.
 */
export const COUNTDOWN_BODY =
  'absolute right-5 bottom-[72px] left-5 flex flex-col items-start gap-4 md:right-10 md:bottom-[84px] md:left-10 lg:right-auto lg:bottom-8';

export const COUNTDOWN_COUNT = 'flex items-baseline gap-3 text-white';

export const COUNTDOWN_NUMBER =
  'text-[96px] leading-[80px] font-extrabold tracking-[-0.06em] tabular-nums md:text-[150px] md:leading-[118px]';

/** "Tonight" in the number's line box, smaller so it fits a phone */
export const COUNTDOWN_TONIGHT =
  'text-[56px] leading-[80px] font-extrabold tracking-[-0.04em] md:text-[96px] md:leading-[118px]';

export const COUNTDOWN_UNIT =
  'text-title-2 font-semibold md:text-[24px] md:leading-[28px]';

export const COUNTDOWN_TRACK =
  'relative h-0.5 w-full max-w-[420px] rounded-2 bg-white/18 md:w-[420px]';

/**
 * The logo's link: the Feature variant's logo box height. A fixed height, so
 * the count above never moves between a premiere with a logo and one without
 * (the written title keeps to one line: `oneLine`).
 */
export const COUNTDOWN_TITLE_LINK =
  'flex h-12 max-w-full items-end md:h-16 md:max-w-[420px]';

export const COUNTDOWN_FACTS = 'max-w-[420px]';

/** "Open", for the day's only premiere */
export const COUNTDOWN_FOOT =
  'absolute right-5 bottom-5 left-5 z-3 flex md:right-10 md:bottom-8 md:left-10 lg:right-8 lg:left-auto lg:max-w-[55%] lg:justify-end';

/** The crossfade of the backdrops (the foreground arrives behind them, `textArrival`) */
export const COUNTDOWN_FADE = 'transition-opacity duration-300';
