import type { ReactNode } from 'react';

import { calendarGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { TILE_SHADOW_DEEP } from '@/components/ui/tile/tileShadow';
import cn from '@/lib/cn';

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
  'flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain scrollbar-none -mx-1.5 -my-1.5 -mr-4 scroll-pl-1.5 px-1.5 py-1.5 pr-4 *:w-28 *:shrink-0 *:snap-start',
  'md:m-0 md:grid md:grid-cols-7 md:gap-4 md:overflow-visible md:p-0 md:*:w-auto md:[&>li:nth-child(n+8)]:hidden',
);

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
    <div className="mb-2.5 flex flex-col gap-3 overflow-hidden rounded-14 bg-white/3 p-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.07)] md:mb-4 md:gap-5 md:rounded-16 md:p-6">
      <div className="flex items-end justify-between gap-6">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12px] leading-4 text-white/60 md:text-meta">
            <Icon glyph={calendarGlyph} size={12} />
            Today’s network, a different one each day
          </span>
          <h3 className="text-title-3 md:text-[20px] md:leading-7">{title}</h3>
        </div>
        {pill ? <div className="shrink-0 max-md:hidden">{pill}</div> : null}
      </div>
      <ul className={POSTERS}>{children}</ul>
      {all}
    </div>
  );
}
