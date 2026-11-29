import type { ReactNode } from 'react';
import cn from '@/lib/cn';

import { PICK_WIDTH } from './pickRow';

type Backed = Readonly<{
  /** The pick's backdrop, blurred under the card (rendered by the server) */
  ambient: ReactNode;
  id: number;
}>;

/** The fades the pill switcher had: the card's 450ms, the glow's 1.2s */
export const STAGE_EASE = 'ease-[cubic-bezier(0.2,0.8,0.2,1)]';

/**
 * Where the card in view rests: a single pick fills the row, the others
 * snap to its start, and the last one can only reach its end
 */
type Rest = 'alone' | 'end' | 'start';

const restOf = (index: number, count: number): Rest => {
  if (count === 1) {
    return 'alone';
  }
  return index === count - 1 ? 'end' : 'start';
};

/**
 * The stage's drop shadow, outside the rail: a scroller clips what it holds
 * in both directions, so a card's own shadow would be cut at the column's
 * edges and under the row. It sits where the card in view rests, the card's
 * width (the rail's content box is the column at every width).
 */
const SHADOW = `absolute inset-y-0 rounded-14 shadow-[0_24px_48px_-20px_rgb(0_0_0/0.8)] transition-opacity duration-450 ${STAGE_EASE} data-[in-view=false]:opacity-0`;

const SHADOW_AT: Readonly<Record<Rest, string>> = {
  alone: 'inset-x-0',
  end: cn('right-0', PICK_WIDTH),
  start: cn('left-0', PICK_WIDTH),
};

const AMBIENT = `absolute top-14 -bottom-5 blur-[56px] saturate-150 transition-opacity duration-1200 ${STAGE_EASE} data-[in-view=false]:opacity-0 data-[in-view=true]:opacity-45`;

/** The glow from xl, 28px in from the card's sides (80px: the gap and the peek) */
const AMBIENT_AT: Readonly<Record<Rest, string>> = {
  alone: 'inset-x-7',
  end: 'right-7 left-[108px]',
  start: 'right-[108px] left-7',
};

const LAYER = 'pointer-events-none absolute inset-0 z-0';

/**
 * What sits behind the row and follows the card in view: the blurred
 * backdrops (xl) and the stage's shadow
 */
export default function PickBacking({
  active,
  picks,
}: Readonly<{ active: number; picks: ReadonlyArray<Backed> }>) {
  const count = picks.length;
  const resting = restOf(active, count);
  const rests: ReadonlyArray<Rest> = count === 1 ? ['alone'] : ['start', 'end'];
  const glowLayer = cn(LAYER, 'hidden xl:block');
  return (
    <>
      <div aria-hidden="true" className={glowLayer}>
        {picks.map((pick, index) => {
          const className = cn(AMBIENT, AMBIENT_AT[restOf(index, count)]);
          const inView = index === active;
          return (
            <span className={className} data-in-view={inView} key={pick.id}>
              {pick.ambient}
            </span>
          );
        })}
      </div>
      <div aria-hidden="true" className={LAYER}>
        {rests.map((rest) => {
          const className = cn(SHADOW, SHADOW_AT[rest]);
          const inView = rest === resting;
          return (
            <span
              className={className}
              data-in-view={inView}
              data-rest={rest}
              key={rest}
            />
          );
        })}
      </div>
    </>
  );
}
