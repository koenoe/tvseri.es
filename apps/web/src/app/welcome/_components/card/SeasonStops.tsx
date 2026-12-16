'use client';

import type { AppWelcome } from '@tvseri.es/schemas';

import { HIT_Y } from '@/components/ui/button/hitArea';
import { fill } from '@/lib/welcome/copy';

import PickerPanel from './PickerPanel';

/** A season stop: 40px drawn, 44px to the pointer (the rows are 10px apart) */
const SEASON_STOP = `${HIT_Y[2]} relative flex min-h-10 cursor-pointer select-none items-center justify-center rounded-10 bg-white/6 px-3 text-body-sm font-medium whitespace-nowrap text-white/80 tabular-nums shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] transition-[background-color,color,scale] duration-150 hover:bg-white/14 hover:text-white active:scale-96`;

/**
 * Watched's season picker in the focus card, for a series with more
 * seasons than fit as buttons: every season but the last (that one is All
 * of it) as a stop, "seen up to the end of season n"
 */
export default function SeasonStops({
  onPick,
  seasons,
  welcome,
}: Readonly<{
  onPick: (seasonNumber: number) => void;
  seasons: ReadonlyArray<number>;
  welcome: AppWelcome;
}>) {
  const stops = seasons.slice(0, -1);
  return (
    <PickerPanel
      note={welcome.watched.seasonNote}
      title={welcome.watched.question}
    >
      {/* 4px all round inside the scroll, so a stop's focus ring and reach aren't clipped */}
      <div className="-m-1 grid max-h-[208px] grid-cols-2 gap-2.5 overflow-y-auto overscroll-contain p-1 pr-2 [scrollbar-width:thin] min-[400px]:grid-cols-3 sm:grid-cols-4">
        {stops.map((seasonNumber) => {
          const pick = () => onPick(seasonNumber);
          const label = fill(welcome.watched.season, { n: seasonNumber });
          return (
            <button
              className={SEASON_STOP}
              key={seasonNumber}
              onClick={pick}
              type="button"
            >
              {label}
            </button>
          );
        })}
      </div>
    </PickerPanel>
  );
}
