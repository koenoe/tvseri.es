import type { ReactNode } from 'react';

import ClosableBlock from '@/components/motion/ClosableBlock';
import QuietClose from '@/components/ui/button/QuietClose';

import {
  STRIP_CELL,
  SYNC_STRIP_ALONE,
  SYNC_STRIP_ALONE_WIDTH,
} from './continueLayout';
import type useStripClose from './useStripClose';

/** Where the strip has its chevron while the sync runs */
const CLOSE_PLACE = 'top-4 right-[5px]';

const PLACE = {
  /** In that row's place, at the top of Home's column, at the side column's width */
  alone: {
    box: SYNC_STRIP_ALONE,
    inner: SYNC_STRIP_ALONE_WIDTH,
    slot: 'sync-strip-alone',
  },
  /** The head of Continue watching's side column */
  side: { box: STRIP_CELL, inner: undefined, slot: undefined },
} as const;

/**
 * A first sync's strip (`SyncStrip`) in its place on Home, with its × once
 * the sync is done (beside the strip's link, never in it). The placeholder
 * takes the same boxes (`SyncStripGhost` inside).
 */
export default function SyncStripPlace({
  children,
  place,
  strip,
}: Readonly<{
  children: ReactNode;
  place: keyof typeof PLACE;
  strip: ReturnType<typeof useStripClose>;
}>) {
  const { box, inner, slot } = PLACE[place];
  return (
    <ClosableBlock box={strip.box} className={box} open={strip.open}>
      <div className={inner} data-slot={slot}>
        <div className="relative">
          {children}
          {strip.close ? (
            <QuietClose
              className={CLOSE_PLACE}
              label="Close"
              onClick={strip.close}
            />
          ) : null}
        </div>
      </div>
    </ClosableBlock>
  );
}
