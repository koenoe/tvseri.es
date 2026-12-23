import type { ReactNode } from 'react';
import Badge from '@/components/ui/button/Badge';
import { FLAT, Ghost, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { LaneGhost as BaseLaneGhost } from '@/components/ui/lane/Lane';
import { PROFILE_LANE } from '@/components/ui/lane/laneLooks';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import {
  GHOST_BODY,
  GHOST_FULL,
  GHOST_MORE,
  GHOST_ROWS,
} from '../overview/laneGhosts';
import { LANE_LINK_CLASS, LANE_ROW } from './Lane';

const DOT = <Ghost className="size-2 shrink-0 rounded-full" />;
const COUNT = <Badge className={FLAT} variant="count" {...GHOST_FULL} />;
const SHOW_ALL_GHOST = cn(
  'mt-2.5 h-11 w-32 self-center rounded-full',
  GHOST_FILL,
);

/**
 * Skeletons mirror the component: the lane's own panel and header with the real
 * title. The panel pulses as one layer; the ghosts inside carry the fill only.
 * A full lane; the marks are for a hint that says what this profile had here
 * (`laneGhostRules`).
 */
export default function LaneGhost({
  children,
  className,
  count = true,
  emptyLink = false,
  link,
  title,
}: Readonly<{
  children: ReactNode;
  /** The lane shows a count pill beside its title (Coming up has none) */
  count?: boolean;
  /** The panel's own size or tint where the lane sets one */
  className?: string;
  /** Its link stays when it's empty */
  emptyLink?: boolean;
  link?: ReactNode;
  title: string;
}>) {
  const pill = count ? COUNT : undefined;
  const mark = emptyLink ? undefined : GHOST_FULL;
  const aside = link ? (
    <span className={LANE_LINK_CLASS} {...mark}>
      {link}
    </span>
  ) : null;
  return (
    <BaseLaneGhost
      aside={aside}
      className={className}
      count={pill}
      dot={DOT}
      look={PROFILE_LANE}
      title={title}
    >
      <div className="contents" {...GHOST_BODY}>
        {children}
      </div>
    </BaseLaneGhost>
  );
}

export const LANE_ROW_GHOST = cn(LANE_ROW, GHOST_FILL);

/**
 * `alone`: in a section head over a block that pulses on its own, so the bar
 * pulses too
 */
export function LinkGhost({
  alone = false,
  width,
}: Readonly<{ alone?: boolean; width: string }>) {
  const line = cn('text-body-sm', alone && PULSE);
  return <TextLine className={line} width={width} />;
}

export function ShowAllGhost() {
  return <span className={SHOW_ALL_GHOST} {...GHOST_MORE} />;
}

export function GhostRows({
  children,
  className,
  count,
}: Readonly<{ children: ReactNode; className: string; count: number }>) {
  return (
    <div className={className} {...GHOST_ROWS}>
      {Array.from({ length: count }, (_, index) => (
        <div className="contents" key={index}>
          {children}
        </div>
      ))}
    </div>
  );
}
