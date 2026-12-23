import type { BingePick, BingeWallKey } from '@tvseri.es/schemas';
import { useState } from 'react';

import WatchlistToggleRow from '@/components/marking/WatchlistToggleRow';
import PageSlide, { PAGE_HEAD } from '@/components/motion/PageSlide';
import RollingCount from '@/components/motion/RollingCount';
import CircleButton from '@/components/ui/button/CircleButton';
import { BAR_GLASS } from '@/components/ui/glass/glass';
import { minusGlyph, plusGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';
import { nightsPlan, paceOf } from '@/lib/home/bingeWall/nights';

import {
  PANEL,
  PANEL_COUNT,
  PANEL_DATE,
  PANEL_DONE,
  PANEL_STEPS,
  PANEL_WATCHLIST,
} from './layout';
import { streamedState } from './savedState';

/** The panel lies over the picture's link: only its controls take a press */
const GLASS_PANEL = cn(PANEL, BAR_GLASS);
const STEPS = cn(PANEL_STEPS, 'pointer-events-auto');
const WATCHLIST = cn(PANEL_WATCHLIST, 'pointer-events-auto');

/**
 * When a binge is done: so many episodes a night, and the last night. The date
 * rolls the way time goes: a later one comes from below.
 */
export default function NightsPanel({
  pick,
  today,
  wall,
}: Readonly<{
  pick: BingePick;
  /** `YYYY-MM-DD`, the viewer's */
  today: string;
  wall: BingeWallKey;
}>) {
  const { episodes, minutes, own, series } = pick;
  const { max, start } = paceOf(wall, episodes);
  const [{ direction, perNight }, setPace] = useState({
    direction: 1,
    perNight: start,
  });
  const plan = nightsPlan({ episodes, minutes, perNight, today });
  // more a night is done sooner
  const step = (by: 1 | -1) => () =>
    setPace((pace) => {
      const next = Math.min(max, Math.max(1, pace.perNight + by));
      return next === pace.perNight ? pace : { direction: -by, perNight: next };
    });
  const fewer = step(-1);
  const more = step(1);
  // still focusable at an end, so the keyboard keeps its place
  const least = perNight <= 1;
  const most = perNight >= max;
  const state = streamedState(pick);
  return (
    <div className={GLASS_PANEL} data-opened-words="">
      <div aria-live="polite" className={PANEL_DONE}>
        <p className="text-meta text-white/80">{plan.done}</p>
        <div className={PANEL_DATE}>
          <PageSlide
            className="w-full"
            direction={direction}
            pageKey={plan.finishDay}
            variants={PAGE_HEAD}
          >
            {plan.finish}
          </PageSlide>
        </div>
      </div>
      <div className={STEPS}>
        <CircleButton
          aria-disabled={least}
          icon={minusGlyph}
          label="Fewer a night"
          onClick={fewer}
          size={44}
        />
        <span className={PANEL_COUNT}>
          <span className="block text-title-3 text-white">
            <RollingCount value={perNight} /> a night
          </span>
          <span className="block text-meta text-white/80 tabular-nums">
            {plan.nightly}
          </span>
        </span>
        <CircleButton
          aria-disabled={most}
          icon={plusGlyph}
          label="More a night"
          onClick={more}
          size={44}
        />
      </div>
      {/* a series they're in is no longer one to save for later */}
      {own === 'watching' ? null : (
        <WatchlistToggleRow
          className={WATCHLIST}
          id={series.id}
          size="lg"
          streamed={state}
          title={series.title}
        />
      )}
    </div>
  );
}
