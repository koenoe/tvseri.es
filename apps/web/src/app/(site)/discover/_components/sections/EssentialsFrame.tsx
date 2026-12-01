import type { ReactNode } from 'react';

import {
  CARD_GAP,
  CARD_KICKER,
  CARD_PAD,
  CARD_SURFACE,
  CARD_TITLE,
} from '@/components/ui/card/cardStyles';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { TILE_SHADOW_DEEP } from '@/components/ui/tile/tileShadow';
import cn from '@/lib/cn';

/** The card's frame: the surface, padding and header gap Go deeper shares */
const FRAME = cn(
  'mb-2.5 flex flex-col overflow-hidden md:mb-4',
  CARD_SURFACE,
  CARD_PAD,
  CARD_GAP,
);

/** Seven across on desktop (the eighth waits for a phone's row) */
export const ESSENTIALS_POSTERS = [0, 1, 2, 3, 4, 5, 6];

/**
 * Desktop: seven posters across the card. A phone: a row 112 wide each that
 * swipes and runs out at the card's edge, with room round the posters for
 * their focus ring.
 */
const POSTERS = cn(
  TILE_SHADOW_DEEP,
  '[--tile-radius:10px]',
  'flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain scrollbar-none -mx-1.5 -my-1.5 -mr-5 scroll-pl-1.5 px-1.5 py-1.5 pr-5 *:w-28 *:shrink-0 *:snap-start',
  'md:m-0 md:grid md:grid-cols-7 md:gap-4 md:overflow-visible md:p-0 md:*:w-auto md:[&>li:nth-child(n+8)]:hidden',
);

const KICKER = cn('inline-flex items-center gap-1.5', CARD_KICKER);

/** A phone's "All 99 FX series" row (the link, and its ghost): 44px tall, gone from md */
export const ESSENTIALS_ALL_ROW = 'flex min-h-11 items-center gap-2 md:hidden';

/**
 * The Essentials card's frame (`EssentialsCard`, its skeleton and failed
 * state): the kicker, the title, the "All" pill on desktop, the posters,
 * and a phone's "All" row under them
 */
export default function EssentialsFrame({
  all,
  children,
  pill,
  title,
}: Readonly<{
  /** a phone's "All 99 FX series" row */
  all?: ReactNode;
  children: ReactNode;
  /** desktop's "All 99 series" pill */
  pill?: ReactNode;
  title: ReactNode;
}>) {
  return (
    <div className={FRAME}>
      <div className="flex items-end justify-between gap-6">
        <div className="flex min-w-0 flex-col gap-2">
          <span className={KICKER}>
            <Icon glyph={calendarGlyph} size={12} />
            Today’s network, a different one each day
          </span>
          <h3 className={CARD_TITLE}>{title}</h3>
        </div>
        {pill ? <div className="shrink-0 max-md:hidden">{pill}</div> : null}
      </div>
      <ul className={POSTERS}>{children}</ul>
      {all}
    </div>
  );
}
