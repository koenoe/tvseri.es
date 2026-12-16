import type { CSSProperties, ReactNode } from 'react';
import { Ghost } from '@/components/ui/ghost/ghosts';
import Dot from '@/components/ui/lane/Dot';
import BaseLane, {
  LaneGhost as BaseLaneGhost,
} from '@/components/ui/lane/Lane';
import { STATS_LANE } from '@/components/ui/lane/laneLooks';
import cn from '@/lib/cn';
import { LANE_GHOST_HEIGHT } from './laneSize';

const DOT = <Dot />;
const GHOST_DOT = <Ghost className="size-2 shrink-0 rounded-full" />;

/**
 * A block on a dark card: the shared lane panel in Stats' look (`STATS_LANE`).
 */
export default function Lane({
  aside,
  badge,
  children,
  className,
  id,
  title,
}: Readonly<{
  aside?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
  className?: string;
  id: string;
  title: ReactNode;
}>) {
  return (
    <BaseLane
      aside={aside}
      className={className}
      count={badge}
      dot={DOT}
      id={id}
      look={STATS_LANE}
      title={title}
    >
      {children}
    </BaseLane>
  );
}

/**
 * A lane while it streams (skeletons mirror the block, flat ghosts only): the
 * card's box (`className` gives its measured size where the content's height
 * follows the data), the static name as real text (a name that carries data is
 * a bar). The card pulses as one layer.
 */
export function LaneGhost({
  children,
  className,
  height,
  title,
}: Readonly<{
  children: ReactNode;
  className?: string;
  /** Its height at both widths, from the block's parts (`ghostHeight`) */
  height?: CSSProperties;
  title: ReactNode;
}>) {
  const classes = cn(height && LANE_GHOST_HEIGHT, className);
  return (
    <BaseLaneGhost
      className={classes}
      dot={GHOST_DOT}
      look={STATS_LANE}
      style={height}
      title={title}
    >
      {children}
    </BaseLaneGhost>
  );
}
